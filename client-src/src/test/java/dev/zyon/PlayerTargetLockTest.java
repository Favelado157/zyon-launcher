package dev.zyon;
import java.util.UUID;
import org.junit.Test;
import static org.junit.Assert.*;
public class PlayerTargetLockTest {
 @Test public void firstHitRemainsLockedWhenAnotherPlayerIsHit(){
  UUID first=UUID.randomUUID(),other=UUID.randomUUID();PlayerTargetLock lock=new PlayerTargetLock();
  lock.manualHit(first);lock.manualHit(other);assertEquals(first,lock.id());
  lock.died(other);assertEquals(first,lock.id());
  lock.died(first);assertNull(lock.id());lock.manualHit(other);assertEquals(other,lock.id());
 }
 @Test public void disablingDeathOrWorldChangeCanResetTheLock(){
  PlayerTargetLock lock=new PlayerTargetLock();lock.manualHit(null);assertNull(lock.id());
  UUID first=UUID.randomUUID();lock.manualHit(first);lock.clear();assertNull(lock.id());
  UUID second=UUID.randomUUID();lock.manualHit(second);assertEquals(second,lock.id());
 }
 @Test public void defaultModeWaitsForManualPlayerAndCircleCanBeDisabled(){
  java.util.List<Feature> features=new java.util.ArrayList<Feature>();Catalog.register(features);Feature aura=null;
  for(Feature f:features)if(f.id.equals("killaura"))aura=f;
  assertNotNull(aura);assertEquals(1,aura.setting("targetMode").integer());assertTrue(aura.flag("circle"));
 }
 @Test public void hookCapturesOnlyTheVanillaManualClickAndPreservesItsAttack()throws Exception{
  org.objectweb.asm.tree.ClassNode c=new org.objectweb.asm.tree.ClassNode();
  try(java.io.InputStream in=getClass().getResourceAsStream("/net/minecraft/client/Minecraft.class")){new org.objectweb.asm.ClassReader(in).accept(c,0);}
  int manual=0,attacks=0;for(org.objectweb.asm.tree.MethodNode m:c.methods)for(org.objectweb.asm.tree.AbstractInsnNode i:m.instructions.toArray())if(i instanceof org.objectweb.asm.tree.MethodInsnNode){
   org.objectweb.asm.tree.MethodInsnNode call=(org.objectweb.asm.tree.MethodInsnNode)i;
   if(call.owner.equals("dev/zyon/platform/Hooks")&&call.name.equals("manualAttack")){manual++;assertEquals("clickMouse",m.name);assertEquals(org.objectweb.asm.Opcodes.DUP2,i.getPrevious().getOpcode());}
   if(m.name.equals("clickMouse")&&call.owner.equals("net/minecraft/client/multiplayer/PlayerControllerMP")&&call.name.equals("attackEntity"))attacks++;
  }
  assertEquals(1,manual);assertEquals(1,attacks);
  assertNotNull(Class.forName("net.minecraft.client.Minecraft",false,getClass().getClassLoader()).getDeclaredMethod("clickMouse"));
 }
}
