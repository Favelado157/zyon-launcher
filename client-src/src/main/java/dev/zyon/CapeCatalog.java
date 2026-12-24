package dev.zyon;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.util.HashMap;
import java.util.Map;
/** Bundled, original Zyon cape designs. Textures are generated locally at runtime. */
public final class CapeCatalog {
 private static final String[][] DATA={
  {"aurora","092d54","26bde1","d4fbff","chevron"},{"cherry","6e214c","f28eb4","ffe6f3","petal"},
  {"ender","211b3b","9c5cff","e3d7ff","eye"},{"nether","511e24","ee603b","ffc064","ember"},
  {"diamond","064c66","36d9ed","d9ffff","gem"},{"emerald","07583e","43da92","d1ffe3","gem"},
  {"creeper","164d32","63d45e","d8ff9b","pixel"},{"ocean","082c55","198ee8","a9edff","wave"},
  {"redstone","48191d","ec3d52","ffb1a4","circuit"},{"sunset","4e285d","f27d4f","ffd47b","stripes"},
  {"ice","315473","b5eeff","f4ffff","snow"},{"zyon-neon","071d37","1285d7","4cecff","zyon"}
 };
 private static final Map<String,String[]> CAPES=new HashMap<String,String[]>();
 static{for(String[] row:DATA)CAPES.put(row[0],row);}
 private CapeCatalog(){}
 public static BufferedImage image(String id){
  String[] row=CAPES.get(id);if(row==null)return null;
  BufferedImage image=new BufferedImage(64,32,BufferedImage.TYPE_INT_ARGB);Graphics2D g=image.createGraphics();
  try{
   Color base=Color.decode("#"+row[1]),accent=Color.decode("#"+row[2]),light=Color.decode("#"+row[3]);
   g.setColor(base);g.fillRect(0,0,64,32);g.setColor(accent);
   if("stripes".equals(row[4])){g.fillRect(0,4,64,5);g.fillRect(0,14,64,5);g.fillRect(0,24,64,5);}
   else if("wave".equals(row[4])){for(int y=5;y<32;y+=10){for(int x=0;x<64;x+=16){int shift=((x/16)%2)*5;g.fillRect(x,y+shift,16,5);}}}
   else if("chevron".equals(row[4])||"zyon".equals(row[4])){for(int y=2;y<32;y+=12){for(int x=0;x<64;x+=16){g.fillRect(x,y,8,4);g.fillRect(x+4,y+4,8,4);g.fillRect(x+8,y+8,8,4);}}}
   else if("circuit".equals(row[4])){for(int x=4;x<64;x+=16){g.fillRect(x,5,4,18);g.fillRect(x,5,10,4);g.fillRect(x+4,19,8,4);g.fillRect(x+8,3,4,4);g.fillRect(x+8,17,4,4);}}
   else if("petal".equals(row[4])){for(int y=4;y<32;y+=12)for(int x=4;x<64;x+=16){g.fillRect(x+4,y,4,4);g.fillRect(x,y+4,4,4);g.fillRect(x+8,y+4,4,4);g.fillRect(x+4,y+8,4,4);}}
   else if("snow".equals(row[4])){for(int y=6;y<32;y+=12)for(int x=4;x<64;x+=16){g.fillRect(x+5,y,3,12);g.fillRect(x,y+4,13,3);g.fillRect(x+2,y+2,3,3);g.fillRect(x+8,y+7,3,3);}}
   else if("ember".equals(row[4])||"gem".equals(row[4])){for(int x=0;x<64;x+=16){g.fillRect(x+4,5,8,4);g.fillRect(x+2,9,12,10);g.fillRect(x+4,19,8,6);g.fillRect(x+6,25,4,4);}}
   else {for(int y=4;y<32;y+=12)for(int x=4;x<64;x+=16){g.fillRect(x,y,4,4);g.fillRect(x+8,y+4,4,4);g.fillRect(x+4,y+8,4,4);}}
   g.setColor(light);g.fillRect(28,2,8,3);g.fillRect(24,5,16,3);g.fillRect(20,8,24,3);g.fillRect(24,11,16,3);g.fillRect(28,14,8,3);
  }finally{g.dispose();}
  return image;
 }
}
