package dev.zyon;
import net.minecraft.entity.EntityLivingBase;
import net.minecraft.entity.boss.*;
import net.minecraft.entity.monster.*;
import net.minecraft.entity.passive.*;
import net.minecraft.entity.item.EntityArmorStand;
import net.minecraft.init.Bootstrap;
import org.junit.Test;
import static org.junit.Assert.*;
public class AutoclickTargetsTest {
 @Test public void acceptsHostilePassiveUtilityAquaticAmbientAndBossMobs(){
  Bootstrap.register();
  EntityLivingBase[] mobs={new EntityIronGolem(null),new EntitySnowman(null),new EntityVillager(null),new EntityBat(null),new EntitySquid(null),new EntityPig(null),new EntityCow(null),new EntitySheep(null),new EntityChicken(null),new EntityWolf(null),new EntityOcelot(null),new EntityRabbit(null),new EntityZombie(null),new EntitySkeleton(null),new EntityCreeper(null),new EntitySpider(null),new EntityEnderman(null),new EntitySlime(null),new EntityGhast(null),new EntityBlaze(null),new EntityGuardian(null),new EntityDragon(null),new EntityWither(null)};
  for(EntityLivingBase mob:mobs)assertTrue(mob.getClass().getSimpleName(),Engine.autoclickTarget(mob,null));
 }
 @Test public void acceptsDragonHitboxPartsAndRejectsDeadParent(){
  Bootstrap.register();EntityDragon dragon=new EntityDragon(null);
  EntityDragonPart head=new EntityDragonPart(dragon,"head",3,3);
  assertTrue(Engine.autoclickTarget(head,null));dragon.setHealth(0);assertFalse(Engine.autoclickTarget(head,null));
 }
 @Test public void rejectsSelfDeadMobsAndArmorStands(){
  Bootstrap.register();EntityIronGolem golem=new EntityIronGolem(null);
  assertFalse(Engine.autoclickTarget(null,null));assertFalse(Engine.autoclickTarget(golem,golem));
  assertFalse(Engine.autoclickTarget(new EntityArmorStand(null),null));
  golem.setHealth(0);assertFalse(Engine.autoclickTarget(golem,null));
  golem.setHealth(100);golem.isDead=true;assertFalse(Engine.autoclickTarget(golem,null));
 }
}
