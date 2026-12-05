package dev.zyon;
/** Both modules share a single clock: combine rates without double attacks. */
public final class CombatFlow {
 private CombatFlow(){}
 public static double rate(double aura,double click,boolean userClicking){return userClicking?Math.max(aura,click):aura;}
}
