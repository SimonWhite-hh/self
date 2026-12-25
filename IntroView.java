package personal.shiri;

import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.os.SystemClock;
import android.view.View;

final class IntroView extends View {
  private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
  private final Path[] letters = {sPath(), ePath(), iPath(), fPath()};
  private long started;
  private boolean revealing;
  private final boolean motion = ValueAnimator.areAnimatorsEnabled();

  IntroView(Context context) {
    super(context);
    setClickable(true);
    setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);
  }

  private float scale() {
    return Math.min(getWidth() * .67f / 1020, getHeight() * .24f / 550);
  }

  int dotX() { return Math.round(getWidth() / 2f + (825 - 657) * scale()); }
  int dotY() { return Math.round(getHeight() / 2f + (398 - 610) * scale()); }
  long remaining() {
    return motion ? (started == 0 ? 500 : Math.max(0, 500 - (SystemClock.uptimeMillis() - started))) : 0;
  }
  void freeze() { revealing = true; invalidate(); }

  private static float ease(float value) {
    float t = Math.max(0, Math.min(1, value));
    return t * t * (3 - 2 * t);
  }

  @Override protected void onDraw(Canvas canvas) {
    super.onDraw(canvas);
    if (started == 0) {
      started = SystemClock.uptimeMillis();
      android.util.Log.i("SelfStartup", "intro first frame");
    }
    long elapsed = SystemClock.uptimeMillis() - started;
    float t = !motion || revealing ? 500 : elapsed;
    canvas.drawColor(Color.WHITE);
    canvas.save();
    canvas.translate(getWidth() / 2f, getHeight() / 2f);
    canvas.scale(scale(), scale());
    canvas.translate(-657, -610);
    for (int index = 0; index < letters.length; index++) {
      boolean stem = index == 2;
      float progress = stem ? ease((t - 80) / 180) : ease((t - 180) / 220);
      paint.setColor(stem ? 0xffff5845 : 0xff8436ef);
      paint.setAlpha(Math.round(255 * progress));
      canvas.save();
      if (stem) {
        canvas.translate(0, 870);
        canvas.scale(1, Math.max(.01f, progress));
        canvas.translate(0, -870);
      } else {
        canvas.translate(0, 45 * (1 - progress));
      }
      canvas.drawPath(letters[index], paint);
      canvas.restore();
    }
    float dot = ease(t / 120);
    paint.setColor(0xffff5845);
    paint.setAlpha(Math.round(255 * dot));
    float pulse = t > 500 ? 1 + .035f * (float)Math.sin((t - 500) / 240) : 1;
    canvas.drawCircle(825, 398 - 75 * (1 - dot), 62 * pulse, paint);
    canvas.restore();
    if (motion && !revealing) postInvalidateOnAnimation();
  }

  private static Path sPath() {
    Path p = new Path();
    p.setFillType(Path.FillType.EVEN_ODD);

    p.moveTo(187, 628);

    p.cubicTo(189, 556, 272, 515, 349, 527);

    p.cubicTo(391, 534, 442, 555, 438, 590);

    p.cubicTo(434, 625, 404, 641, 371, 619);

    p.cubicTo(346, 602, 299, 601, 294, 627);

    p.cubicTo(290, 645, 331, 654, 366, 676);

    p.cubicTo(414, 705, 440, 735, 429, 782);

    p.cubicTo(411, 857, 341, 893, 271, 882);

    p.cubicTo(213, 877, 150, 839, 149, 797);

    p.cubicTo(149, 752, 182, 730, 215, 745);

    p.cubicTo(235, 757, 244, 774, 269, 777);

    p.cubicTo(306, 781, 334, 752, 311, 735);

    p.cubicTo(291, 721, 236, 707, 208, 680);

    p.cubicTo(192, 665, 183, 646, 187, 628);

    p.close();

    return p;
  }

  private static Path ePath() {
    Path p = new Path();
    p.setFillType(Path.FillType.EVEN_ODD);

    p.moveTo(444, 699);

    p.cubicTo(450, 601, 526, 505, 613, 503);

    p.cubicTo(688, 501, 726, 550, 712, 606);

    p.cubicTo(698, 668, 623, 699, 544, 709);

    p.cubicTo(552, 737, 582, 751, 609, 737);

    p.cubicTo(636, 725, 651, 696, 672, 708);

    p.cubicTo(715, 727, 697, 779, 659, 811);

    p.cubicTo(619, 848, 555, 856, 508, 829);

    p.cubicTo(465, 804, 441, 756, 444, 699);

    p.close();

    p.moveTo(544, 647);

    p.cubicTo(578, 641, 614, 628, 625, 604);

    p.cubicTo(636, 580, 607, 570, 588, 583);

    p.cubicTo(568, 595, 552, 617, 544, 647);

    p.close();

    return p;
  }

  private static Path iPath() {
    Path p = new Path();
    p.setFillType(Path.FillType.EVEN_ODD);

    p.moveTo(801, 481);

    p.cubicTo(846, 479, 870, 509, 862, 549);

    p.lineTo(824, 813);

    p.cubicTo(817, 853, 787, 880, 752, 866);

    p.cubicTo(720, 854, 707, 833, 714, 795);

    p.lineTo(746, 535);

    p.cubicTo(750, 505, 772, 483, 801, 481);

    p.close();

    return p;
  }

  private static Path fPath() {
    Path p = new Path();
    p.setFillType(Path.FillType.EVEN_ODD);

    p.moveTo(938, 546);

    p.cubicTo(953, 475, 994, 409, 1050, 390);

    p.cubicTo(1102, 372, 1160, 394, 1166, 436);

    p.cubicTo(1170, 473, 1137, 503, 1107, 484);

    p.cubicTo(1071, 462, 1050, 496, 1041, 542);

    p.lineTo(1082, 540);

    p.cubicTo(1133, 537, 1131, 592, 1100, 616);

    p.cubicTo(1082, 630, 1059, 631, 1034, 632);

    p.lineTo(1016, 813);

    p.cubicTo(1011, 851, 985, 886, 949, 881);

    p.cubicTo(902, 874, 879, 849, 889, 806);

    p.lineTo(923, 631);

    p.cubicTo(884, 622, 879, 580, 904, 558);

    p.cubicTo(913, 550, 926, 547, 938, 546);

    p.close();

    return p;
  }
}
