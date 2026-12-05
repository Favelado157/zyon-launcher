package dev.zyon;
import java.util.*;
import net.minecraft.potion.Potion;
import net.minecraft.potion.PotionEffect;
/** Snapshot of effects actually supplied by the game/server, not inferred from held items. */
public final class EffectHud {
 private EffectHud(){}
 public static List<PotionEffect> active(Collection<PotionEffect> source){
  List<PotionEffect> rows=new ArrayList<PotionEffect>();if(source!=null)for(PotionEffect e:source)if(e!=null&&e.getDuration()>0&&e.getPotionID()>=0&&e.getPotionID()<Potion.potionTypes.length&&Potion.potionTypes[e.getPotionID()]!=null){PotionEffect copy=new PotionEffect(e);copy.setPotionDurationMax(e.getIsPotionDurationMax());rows.add(copy);}
  Collections.sort(rows,new Comparator<PotionEffect>(){public int compare(PotionEffect a,PotionEffect b){return Integer.compare(a.getPotionID(),b.getPotionID());}});return rows;
 }
 public static String duration(PotionEffect e){if(e.getIsPotionDurationMax())return "**:**";int seconds=Math.max(0,e.getDuration())/20;return String.format(Locale.ROOT,"%d:%02d",seconds/60,seconds%60);}
 public static String level(int amplifier){String[] roman={"I","II","III","IV","V","VI","VII","VIII","IX","X"};return amplifier>=0&&amplifier<roman.length?roman[amplifier]:Integer.toString(Math.max(1,amplifier+1));}
}
