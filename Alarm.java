package personal.shiri;
import android.app.*;
import android.content.*;
import android.os.Build;
import org.json.*;
public class Alarm extends BroadcastReceiver {
 static PendingIntent alarm(Context c,int id,String msg){
  return PendingIntent.getBroadcast(c,id,new Intent(c,Alarm.class).putExtra("msg",msg).putExtra("id",id),PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
 }
 static void schedule(Context c,String json){
  try{
   JSONArray a=new JSONArray(json);
   AlarmManager am=c.getSystemService(AlarmManager.class);
   SharedPreferences p=c.getSharedPreferences("schedule",0);
   int count=p.getInt("count",0);
   for(int i=0;i<count;i++)am.cancel(alarm(c,i,""));
   int n=Math.min(a.length(),250);
   for(int i=0;i<n;i++){
    JSONObject obj=a.getJSONObject(i);
    am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,obj.getLong("at"),alarm(c,i,obj.getString("msg")));
   }
   p.edit().putInt("count",n).apply();
  }catch(JSONException e){throw new IllegalArgumentException(e);}
 }
 public void onReceive(Context c,Intent i){
  int id=i.getIntExtra("id",0);
  String msg=i.getStringExtra("msg");
  NotificationManager n=c.getSystemService(NotificationManager.class);
  if(i.getBooleanExtra("later",false)){
   n.cancel(id);
   c.getSystemService(AlarmManager.class).setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,System.currentTimeMillis()+600000,alarm(c,1000+id,msg));
   return;
  }
  if(Build.VERSION.SDK_INT>=33&&c.checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=0)return;
  n.createNotificationChannel(new NotificationChannel("daily","日程",3));
  PendingIntent later=PendingIntent.getBroadcast(c,id,new Intent(c,Alarm.class).setAction("later").putExtra("id",id).putExtra("msg",msg).putExtra("later",true),PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
  n.notify(id,new Notification.Builder(c,"daily").setSmallIcon(android.R.drawable.ic_popup_reminder).setContentTitle("self")
   .setContentText(msg).setAutoCancel(true).setVisibility(Notification.VISIBILITY_PRIVATE)
   .setContentIntent(PendingIntent.getActivity(c,0,new Intent(c,Main.class),PendingIntent.FLAG_IMMUTABLE))
   .addAction(new Notification.Action.Builder(null,"推迟 10 分钟",later).build()).build());
 }
}
