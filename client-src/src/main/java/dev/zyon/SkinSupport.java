package dev.zyon;
import java.awt.image.BufferedImage;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.util.*;
import java.util.concurrent.*;
import javax.imageio.*;
import javax.imageio.stream.ImageInputStream;
import net.minecraft.client.Minecraft;
import net.minecraft.client.entity.AbstractClientPlayer;
import net.minecraft.client.renderer.texture.DynamicTexture;
import net.minecraft.util.ResourceLocation;
import org.apache.logging.log4j.LogManager;

/** Local player skin plus optional public skins retrieved from the Zyon API by nickname. */
public final class SkinSupport {
 private static final class Entry {volatile ResourceLocation texture;volatile long retry;volatile boolean loading;}
 private static final ConcurrentMap<String,Entry> entries=new ConcurrentHashMap<String,Entry>();
 private static final ThreadPoolExecutor worker=new ThreadPoolExecutor(1,2,30,TimeUnit.SECONDS,new ArrayBlockingQueue<Runnable>(64),new ThreadFactory(){public Thread newThread(Runnable r){Thread t=new Thread(r,"Zyon-skin");t.setDaemon(true);return t;}},new ThreadPoolExecutor.AbortPolicy());
 private static volatile ResourceLocation localTexture;private static long localStamp=Long.MIN_VALUE;
 private SkinSupport(){}
 public static ResourceLocation location(ResourceLocation original,AbstractClientPlayer player){
  if(player==null)return original;Minecraft mc=Minecraft.getMinecraft();if(mc==null)return original;
  if(player==mc.thePlayer)return local(mc,original);
  final String name=player.getName();if(name==null||!name.matches("[A-Za-z0-9_]{3,16}")||entries.size()>=256&&!entries.containsKey(name.toLowerCase(Locale.ROOT)))return original;
  final String key=name.toLowerCase(Locale.ROOT),base=service(mc);if(base.isEmpty())return original;
  Entry entry=entries.get(key);if(entry==null){Entry made=new Entry(),old=entries.putIfAbsent(key,made);entry=old==null?made:old;}
  if(!entry.loading&&entry.texture==null&&System.currentTimeMillis()>=entry.retry){final Entry pending=entry;pending.loading=true;try{worker.execute(new Runnable(){public void run(){loadRemote(mc,name,key,base,pending);}});}catch(RejectedExecutionException e){pending.loading=false;pending.retry=System.currentTimeMillis()+30000;}}
  return entry.texture==null?original:entry.texture;
 }
 private static ResourceLocation local(Minecraft mc,ResourceLocation original){
  File file=new File(mc.mcDataDir,"config/zyon/active-skin.png");long stamp=file.isFile()?file.lastModified()*31L+file.length():-1L;
  synchronized(SkinSupport.class){
   if(stamp==localStamp)return localTexture==null?original:localTexture;
   localStamp=stamp;if(!file.isFile()){delete(mc,localTexture);localTexture=null;return original;}
   try{BufferedImage image=readImage(file);ResourceLocation next=mc.getTextureManager().getDynamicTextureLocation("zyon-local-skin",new DynamicTexture(image));delete(mc,localTexture);localTexture=next;return next;}
   catch(Exception e){delete(mc,localTexture);localTexture=null;LogManager.getLogger("Zyon").warn("Skin local inválida; textura padrão mantida.");return original;}
  }
 }
 private static void loadRemote(final Minecraft mc,final String name,final String key,final String base,final Entry entry){
  HttpURLConnection connection=null;
  try{
   URL url=new URL(base+"/v1/skins/"+URLEncoder.encode(name,"UTF-8"));
   connection=(HttpURLConnection)url.openConnection();connection.setConnectTimeout(2500);connection.setReadTimeout(2500);connection.setInstanceFollowRedirects(false);connection.setRequestProperty("User-Agent","ZyonLauncher/2");
   if(connection.getResponseCode()!=200)throw new IOException("Skin indisponível");
   if(connection.getContentLengthLong()>262144)throw new IOException("Skin remota grande demais");
   final BufferedImage image=readImage(connection.getInputStream());
   mc.addScheduledTask(new Runnable(){public void run(){try{ResourceLocation next=mc.getTextureManager().getDynamicTextureLocation("zyon-skin-"+key,new DynamicTexture(image));delete(mc,entry.texture);entry.texture=next;entry.retry=0;}catch(Exception e){entry.retry=System.currentTimeMillis()+30000;}finally{entry.loading=false;}}});
  }catch(Exception e){entry.loading=false;entry.retry=System.currentTimeMillis()+30000;}
  finally{if(connection!=null)connection.disconnect();}
 }
 private static String service(Minecraft mc){
  File file=new File(mc.mcDataDir,"config/zyon/skin-api.txt");if(!file.isFile())return "";
  try{String value=new String(Files.readAllBytes(file.toPath()),StandardCharsets.UTF_8).trim();if(value.isEmpty())return "";URI uri=new URI(value);
   if(!"https".equalsIgnoreCase(uri.getScheme())||uri.getHost()==null||uri.getUserInfo()!=null||uri.getQuery()!=null||uri.getFragment()!=null)return "";
   String path=uri.getPath()==null?"":uri.getPath().replaceAll("/+$","");return uri.getScheme()+"://"+uri.getAuthority()+path;
  }catch(Exception e){return "";}
 }
 private static BufferedImage readImage(File file)throws IOException{if(file.length()<24||file.length()>262144)throw new IOException("Invalid skin size");try(ImageInputStream in=ImageIO.createImageInputStream(file)){return readImage(in);}}
 private static BufferedImage readImage(InputStream source)throws IOException{
  ByteArrayOutputStream bytes=new ByteArrayOutputStream();byte[] buffer=new byte[8192];int n;while((n=source.read(buffer))!=-1){if(bytes.size()+n>262144)throw new IOException("Skin too large");bytes.write(buffer,0,n);}
  try(ImageInputStream in=ImageIO.createImageInputStream(new ByteArrayInputStream(bytes.toByteArray()))){return readImage(in);}
 }
 private static BufferedImage readImage(ImageInputStream in)throws IOException{
  if(in==null)throw new IOException("Invalid skin image");Iterator<ImageReader> readers=ImageIO.getImageReaders(in);if(!readers.hasNext())throw new IOException("Invalid skin image");
  ImageReader reader=readers.next();try{reader.setInput(in);if(reader.getWidth(0)!=64||reader.getHeight(0)!=64)throw new IOException("Skin must be 64x64");BufferedImage image=reader.read(0);if(image==null)throw new IOException("Invalid skin image");return image;}finally{reader.dispose();}
 }
 private static void delete(Minecraft mc,ResourceLocation texture){if(texture!=null)try{mc.getTextureManager().deleteTexture(texture);}catch(Exception ignored){}}
}
