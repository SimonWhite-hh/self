package personal.shiri;
import android.app.*;
import android.os.*;
import android.webkit.*;
import android.view.*;
import android.graphics.Color;
import android.widget.FrameLayout;
import android.net.Uri;
import android.content.Intent;
public class Main extends Activity {
 byte[] pendingFile;
 private synchronized String deviceSecret() throws Exception {
  java.security.KeyStore store = java.security.KeyStore.getInstance("AndroidKeyStore");
  store.load(null);
  String alias = "self-local-vault-25";
  if (!store.containsAlias(alias)) {
   javax.crypto.KeyGenerator generator = javax.crypto.KeyGenerator.getInstance("HmacSHA256", "AndroidKeyStore");
   generator.init(new android.security.keystore.KeyGenParameterSpec.Builder(alias,
     android.security.keystore.KeyProperties.PURPOSE_SIGN).setDigests("SHA-256").build());
   generator.generateKey();
  }
  javax.crypto.Mac mac = javax.crypto.Mac.getInstance("HmacSHA256");
  mac.init((javax.crypto.SecretKey)store.getKey(alias,null));
  return android.util.Base64.encodeToString(mac.doFinal("self/local/vault/25".getBytes(java.nio.charset.StandardCharsets.UTF_8)),android.util.Base64.NO_WRAP);
 }
 public class Bridge {
 @JavascriptInterface public String vaultSecret(){try{return deviceSecret();}catch(Exception e){return "";}}

 @JavascriptInterface public void shareApk(){
  runOnUiThread(()->{
   Uri uri=Uri.parse("content://personal.shiri.install/self.apk");
   Intent share=new Intent(Intent.ACTION_SEND).setType("application/vnd.android.package-archive")
      .putExtra(Intent.EXTRA_STREAM,uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
   share.setClipData(android.content.ClipData.newRawUri("self.apk",uri));
   startActivity(Intent.createChooser(share,"分享 self 安装包"));
  });
 }
 @JavascriptInterface public void startupStage(String stage){
  switch(stage){
   case "auth started": case "vault opened": case "page rendered":
    android.util.Log.i("SelfStartup",stage);
  }
 }
 @JavascriptInterface public void introReady(){
  runOnUiThread(()->{
   if(intro==null){
    w.evaluateJavascript("window.selfNativeIntroFinished && window.selfNativeIntroFinished()",null);
    return;
   }
   android.util.Log.i("SelfStartup","web content prepared");
   w.postVisualStateCallback(0,new WebView.VisualStateCallback(){
    @Override public void onComplete(long requestId){
     android.util.Log.i("SelfStartup","web visual state ready");
     if(intro!=null) intro.postDelayed(()->revealIntro(),intro.remaining());
    }
   });
  });
 }
 @JavascriptInterface public String safeArea(){return safeArea;}
 @JavascriptInterface public void appearance(boolean dark, int rgb){
  runOnUiThread(()->{
   int color=rgb|0xff000000;
   w.setBackgroundColor(color);
   getWindow().setBackgroundDrawable(new android.graphics.drawable.ColorDrawable(color));
   int flags=layoutFlags;
   if(!dark) flags|=View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR|View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
   getWindow().getDecorView().setSystemUiVisibility(flags);
  });
 }
 @JavascriptInterface public void schedule(String s){Alarm.schedule(Main.this,s);}
 @JavascriptInterface public void enable(){if(Build.VERSION.SDK_INT>=33)runOnUiThread(()->requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},10));}
 @JavascriptInterface public void write(String name,String data){
 pendingFile=android.util.Base64.decode(data,0);
 runOnUiThread(()->startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).setType("application/octet-stream").addCategory(Intent.CATEGORY_OPENABLE).putExtra(Intent.EXTRA_TITLE,name),6));
 }
 @JavascriptInterface public void notify(String msg){
 NotificationManager n=getSystemService(NotificationManager.class);
 n.createNotificationChannel(new NotificationChannel("daily","日程",3));
 n.notify(1,new Notification.Builder(Main.this,"daily").setSmallIcon(android.R.drawable.ic_popup_reminder).setContentTitle("self").setContentText(msg).setContentIntent(PendingIntent.getActivity(Main.this,0,new Intent(Main.this,Main.class),PendingIntent.FLAG_IMMUTABLE)).build());
 }
 }
 public static class ApkShare extends android.content.ContentProvider {
  @Override public boolean onCreate(){return true;}
  private void check(Uri uri){if(!"/self.apk".equals(uri.getPath()))throw new SecurityException("Unknown file");}
  @Override public android.os.ParcelFileDescriptor openFile(Uri uri,String mode) throws java.io.FileNotFoundException {
   check(uri);
   if(!"r".equals(mode))throw new SecurityException("Read only");
   return android.os.ParcelFileDescriptor.open(new java.io.File(getContext().getApplicationInfo().sourceDir),android.os.ParcelFileDescriptor.MODE_READ_ONLY);
  }
  @Override public String getType(Uri uri){check(uri);return "application/vnd.android.package-archive";}
  @Override public android.database.Cursor query(Uri uri,String[] projection,String selection,String[] args,String order){
   check(uri);
   String[] columns=projection!=null?projection:new String[]{android.provider.OpenableColumns.DISPLAY_NAME,android.provider.OpenableColumns.SIZE};
   Object[] values=new Object[columns.length];
   for(int i=0;i<columns.length;i++){
    if(android.provider.OpenableColumns.DISPLAY_NAME.equals(columns[i]))values[i]="self.apk";
    if(android.provider.OpenableColumns.SIZE.equals(columns[i]))values[i]=new java.io.File(getContext().getApplicationInfo().sourceDir).length();
   }
   android.database.MatrixCursor cursor=new android.database.MatrixCursor(columns);
   cursor.addRow(values);return cursor;
  }
  @Override public Uri insert(Uri u,android.content.ContentValues v){throw new UnsupportedOperationException();}
  @Override public int update(Uri u,android.content.ContentValues v,String s,String[] a){throw new UnsupportedOperationException();}
  @Override public int delete(Uri u,String s,String[] a){throw new UnsupportedOperationException();}
 }
 public void save(Uri uri){
 try(java.io.OutputStream out=getContentResolver().openOutputStream(uri)){out.write(pendingFile);}
 catch(Exception e){android.widget.Toast.makeText(this,"保存失败",1).show();}
 finally{pendingFile=null;}
 }

 WebView w; ValueCallback<Uri[]> upload;
 private IntroView intro;
 private FrameLayout startupFrame;
 private boolean revealingIntro;
 // Compensate common accelerated system settings while honoring disabled or slower motion.
 static long introRevealDuration(float scale){
  if(!Float.isFinite(scale) || scale<0)scale=1f;
  if(scale==0)return 0;
  return Math.round(680f / Math.max(.25f,Math.min(1f,scale)));
 }
 private float animationDurationScale(){
  if(Build.VERSION.SDK_INT>=33)return android.animation.ValueAnimator.getDurationScale();
  return android.provider.Settings.Global.getFloat(getContentResolver(),
      android.provider.Settings.Global.ANIMATOR_DURATION_SCALE,1f);
 }
 private void revealIntro(){
  if(intro==null || revealingIntro || isFinishing())return;
  revealingIntro=true;
  intro.freeze();
  if(!android.animation.ValueAnimator.areAnimatorsEnabled()){
   finishIntro();
   return;
  }
  float animationScale=animationDurationScale();
  long duration=introRevealDuration(animationScale);
  if(duration==0){
   finishIntro();
   return;
  }
  int x=intro.dotX(),y=intro.dotY();
  float radius=(float)Math.hypot(Math.max(x,w.getWidth()-x),Math.max(y,w.getHeight()-y))+2;
  android.animation.Animator reveal=ViewAnimationUtils.createCircularReveal(w,x,y,0,radius);
  reveal.setDuration(duration);
  // Smooth start, steady middle and a gentle stop at the farthest screen corner.
  reveal.setInterpolator(new android.view.animation.PathInterpolator(0.33f,0f,0.67f,1f));
  reveal.addListener(new android.animation.AnimatorListenerAdapter(){
   @Override public void onAnimationEnd(android.animation.Animator animation){finishIntro();}
  });
  w.setTranslationZ(1f);
  android.util.Log.i("SelfStartup","reveal start duration="+duration+" scale="+animationScale);
  reveal.start();
 }
 private void finishIntro(){
  if(intro==null)return;
  startupFrame.removeView(intro);
  intro=null;
  w.setTranslationZ(0);
  android.util.Log.i("SelfStartup","intro finished");
  w.evaluateJavascript("window.selfNativeIntroFinished && window.selfNativeIntroFinished()",null);
 }
 private final int layoutFlags=View.SYSTEM_UI_FLAG_LAYOUT_STABLE|
     View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN|View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION;
 private volatile String safeArea="[0,0,0,0]";
 private void publishInsets(int left,int top,int right,int bottom){
  float dp=getResources().getDisplayMetrics().density;
  String next="["+left/dp+","+top/dp+","+right/dp+","+bottom/dp+"]";
  if(next.equals(safeArea)) return;
  safeArea=next;
  w.evaluateJavascript("window.selfInsets && window.selfInsets("+next+")",null);
 }
 private void setupWindow(){
  Window win=getWindow();
  WindowManager.LayoutParams attrs=win.getAttributes();
  attrs.layoutInDisplayCutoutMode=WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
  win.setAttributes(attrs);
  win.getDecorView().setSystemUiVisibility(layoutFlags | View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
  win.setStatusBarColor(Color.TRANSPARENT);
  win.setNavigationBarColor(Color.TRANSPARENT);
  win.setNavigationBarDividerColor(Color.TRANSPARENT);
  if(Build.VERSION.SDK_INT>=29){
   win.setNavigationBarContrastEnforced(false);
   win.setStatusBarContrastEnforced(false);
  }
  win.setSoftInputMode(Build.VERSION.SDK_INT>=30 ? WindowManager.LayoutParams.SOFT_INPUT_ADJUST_NOTHING : WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
  FrameLayout frame=new FrameLayout(this); frame.setBackgroundColor(Color.WHITE);
  frame.addView(w);
  startupFrame=frame;
  intro=new IntroView(this);
  frame.addView(intro,new FrameLayout.LayoutParams(-1,-1));
  frame.setOnApplyWindowInsetsListener((v,insets)->{
   if(Build.VERSION.SDK_INT>=30){
    android.graphics.Insets edges=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime()|WindowInsets.Type.mandatorySystemGestures());
    publishInsets(edges.left,edges.top,edges.right,edges.bottom);
    return WindowInsets.CONSUMED;
   }
   DisplayCutout cut=insets.getDisplayCutout();
   publishInsets(Math.max(insets.getSystemWindowInsetLeft(),cut==null?0:cut.getSafeInsetLeft()),
       Math.max(insets.getSystemWindowInsetTop(),cut==null?0:cut.getSafeInsetTop()),
       Math.max(insets.getSystemWindowInsetRight(),cut==null?0:cut.getSafeInsetRight()),insets.getSystemWindowInsetBottom());
   return insets.consumeSystemWindowInsets().consumeDisplayCutout();
  });
  setContentView(frame);
  frame.requestApplyInsets();
 }
 protected void onCreate(Bundle b){
 super.onCreate(b);android.util.Log.i("SelfStartup","activity created");w=new WebView(this);w.setBackgroundColor(Color.WHITE);setupWindow();
 w.getSettings().setSupportZoom(false);w.getSettings().setBuiltInZoomControls(false);w.getSettings().setDisplayZoomControls(false);
 w.getSettings().setJavaScriptEnabled(true);w.getSettings().setDomStorageEnabled(true);
 w.getSettings().setAllowFileAccess(false);
 w.setWebViewClient(new WebViewClient(){
 public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){return !r.getUrl().toString().startsWith("https://shiri.example/");}
 public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){
 if(!"shiri.example".equals(r.getUrl().getHost()))return null;
 String name=r.getUrl().getLastPathSegment();
 try{return new WebResourceResponse(name.endsWith(".js")?"text/javascript":name.endsWith(".css")?"text/css":"text/html","UTF-8",getAssets().open(name));}catch(Exception e){return new WebResourceResponse("text/plain","UTF-8",null);}
 }});
 w.setWebChromeClient(new WebChromeClient(){
 public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> cb,FileChooserParams p){
 if(upload!=null)upload.onReceiveValue(null);upload=cb;Intent pick=p.createIntent();if(p.getMode()==WebChromeClient.FileChooserParams.MODE_OPEN_MULTIPLE)pick.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,true);startActivityForResult(pick,5);return true;
 }});
 w.addJavascriptInterface(new Biometrics(this),"DeviceAuth");w.addJavascriptInterface(new Bridge(),"Native");w.postOnAnimation(()->{android.util.Log.i("SelfStartup","web loading");w.loadUrl("https://shiri.example/index.html");});
 }
 @Override public void onBackPressed(){
  w.evaluateJavascript("Boolean(window.selfBack && window.selfBack())",value->{if(!"true".equals(value))Main.super.onBackPressed();});
 }
 protected void onActivityResult(int req,int code,Intent data){
 if(req==6&&code==RESULT_OK)save(data.getData()); if(req==5&&upload!=null){if(code==RESULT_OK&&data!=null&&data.getClipData()!=null){
 android.content.ClipData clips=data.getClipData();Uri[] items=new Uri[clips.getItemCount()];
 for(int i=0;i<items.length;i++)items[i]=clips.getItemAt(i).getUri();
 upload.onReceiveValue(items);
 }else upload.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(code,data));upload=null;}
 }
}


