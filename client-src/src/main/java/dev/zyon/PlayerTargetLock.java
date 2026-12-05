package dev.zyon;
import java.util.UUID;
/** Identity of the first manually attacked player; geometry never changes this lock. */
public final class PlayerTargetLock {
 private UUID id;
 public UUID id(){return id;}
 public void manualHit(UUID player){if(id==null&&player!=null)id=player;}
 public void died(UUID player){if(id!=null&&id.equals(player))clear();}
 public void clear(){id=null;}
}
