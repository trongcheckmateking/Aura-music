package vn.aura.music.player;

import android.graphics.*;
import android.graphics.drawable.GradientDrawable;

/** A narrow diagonal reflection. No screenshots or per-frame bitmap effects. */
final class GlassPane extends GradientDrawable {
  private final Paint edge=new Paint(Paint.ANTI_ALIAS_FLAG);
  private final RectF bounds=new RectF();
  private final boolean light;
  private final float radius;

  GlassPane(float radius,float density,boolean light){
    super(Orientation.TL_BR,null);
    this.light=light;
    this.radius=radius;
    setCornerRadius(radius);
    edge.setStyle(Paint.Style.STROKE);
    edge.setStrokeWidth(Math.max(1,density*.85f));
  }

  @Override protected void onBoundsChange(Rect r){
    super.onBoundsChange(r);
    if(r.isEmpty())return;
    bounds.set(r);
    float half=edge.getStrokeWidth()*.5f;
    bounds.inset(half,half);
    int highlight=light?0x73000000:0xeaffffff;
    int shimmer=light?0x31000000:0x82ffffff;
    int clear=light?0x00000000:0x00ffffff;
    edge.setShader(new LinearGradient(0,0,r.width()*.38f,r.height()*1.8f,
        new int[]{highlight,shimmer,clear,clear,shimmer,highlight},
        new float[]{0,.18f,.36f,.65f,.86f,1},Shader.TileMode.CLAMP));
  }

  void clarity(int value){
    edge.setAlpha(58+Glass.clamp(value)*195/100);
    invalidateSelf();
  }

  @Override public void draw(Canvas canvas){
    super.draw(canvas);
    canvas.drawRoundRect(bounds,radius,radius,edge);
  }
}
