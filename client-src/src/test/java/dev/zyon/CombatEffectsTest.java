package dev.zyon;
import java.util.*;
import net.minecraft.init.Bootstrap;
import net.minecraft.potion.*;
import org.junit.Test;
import static org.junit.Assert.*;
public class CombatEffectsTest {
 @Test public void twoEnabledModulesUseOneClockAndTheFasterConfiguredRate(){
  AttackClock clock=new AttackClock();assertEquals(12,CombatFlow.rate(8,12,true),0);assertEquals(8,CombatFlow.rate(8,12,false),0);assertEquals(15,CombatFlow.rate(15,10,true),0);
  assertTrue(clock.ready(0,CombatFlow.rate(8,12,true)));assertFalse(clock.ready(0,12));assertFalse(clock.ready(80000000,12));assertTrue(clock.ready(84000000,12));
 }
 @Test public void goldenAppleAndPotionEffectsAreListedWithoutExpiredEntries(){
  Bootstrap.register();List<PotionEffect> source=new ArrayList<PotionEffect>();source.add(new PotionEffect(Potion.absorption.id,2400,0));source.add(new PotionEffect(Potion.regeneration.id,100,1));source.add(new PotionEffect(Potion.fireResistance.id,6000,0));source.add(new PotionEffect(Potion.poison.id,0,0));
  List<PotionEffect> rows=EffectHud.active(source);assertEquals(3,rows.size());Set<Integer> ids=new HashSet<Integer>();for(PotionEffect e:rows)ids.add(e.getPotionID());assertTrue(ids.contains(Potion.absorption.id));assertTrue(ids.contains(Potion.regeneration.id));assertTrue(ids.contains(Potion.fireResistance.id));assertFalse(ids.contains(Potion.poison.id));assertEquals("2:00",EffectHud.duration(source.get(0)));assertEquals("0:05",EffectHud.duration(source.get(1)));assertEquals("5:00",EffectHud.duration(source.get(2)));source.clear();assertEquals(3,rows.size());assertTrue(EffectHud.active(source).isEmpty());
 }
 @Test public void effectTimeAndLevelHandleMaximumDurationAndShortRemainders(){
  Bootstrap.register();PotionEffect e=new PotionEffect(Potion.regeneration.id,19,0);assertEquals("0:00",EffectHud.duration(e));e.setPotionDurationMax(true);assertEquals("**:**",EffectHud.duration(e));assertEquals("I",EffectHud.level(0));assertEquals("II",EffectHud.level(1));assertEquals("11",EffectHud.level(10));assertEquals("**:**",EffectHud.duration(EffectHud.active(Arrays.asList(e)).get(0)));assertTrue(EffectHud.active(null).isEmpty());
 }
 @Test public void effectsWidgetIsOptionalAndFitsSmallScreens(){
  Zyon c=new Zyon();Catalog.register(c.features);Feature f=c.feature("effects");assertFalse(f.enabled());assertTrue(Catalog.widget(f));Widgets w=new Widgets(c);for(int[] size:new int[][]{{128,80},{320,240},{1280,720}}){w.move(f,99999,99999,size[0],size[1]);int[] b=w.bounds(f,size[0],size[1]);assertTrue(b[0]>=0&&b[1]>=0&&b[0]+b[2]<=size[0]&&b[1]+b[3]<=size[1]);}
 }
}
