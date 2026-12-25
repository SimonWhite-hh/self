package personal.shiri;
import android.security.keystore.*;
import android.hardware.biometrics.BiometricPrompt;
import android.os.CancellationSignal;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import java.security.KeyStore;
import javax.crypto.*;
import javax.crypto.spec.GCMParameterSpec;
import java.nio.charset.StandardCharsets;
import android.content.SharedPreferences;
final class Biometrics {
 private final Main owner;
 private final SharedPreferences prefs;
 private static final String alias="shiri.device";
 Biometrics(Main a){owner=a;prefs=a.getSharedPreferences("bio",0);}
 @JavascriptInterface public boolean available(){return prefs.contains("cipher");}
 @JavascriptInterface public void clear(){
  prefs.edit().clear().apply();
  try{KeyStore ks=KeyStore.getInstance("AndroidKeyStore");ks.load(null);ks.deleteEntry(alias);}catch(Exception ignored){}
 }
 @JavascriptInterface public void use(String input){
  owner.runOnUiThread(()->prompt(input));
 }
 private void message(String s){android.widget.Toast.makeText(owner,s,1).show();}
 private void prompt(String input){
  try{
   boolean enroll=!input.isEmpty();
   Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
   if(enroll){
    KeyGenerator gen=KeyGenerator.getInstance("AES","AndroidKeyStore");
    gen.init(new KeyGenParameterSpec.Builder(alias,KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT)
      .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
      .setUserAuthenticationRequired(true).setInvalidatedByBiometricEnrollment(true).build());
    cipher.init(Cipher.ENCRYPT_MODE,gen.generateKey());
   }else{
    KeyStore ks=KeyStore.getInstance("AndroidKeyStore");ks.load(null);
    cipher.init(Cipher.DECRYPT_MODE,ks.getKey(alias,null),new GCMParameterSpec(128,Base64.decode(prefs.getString("iv",""),0)));
   }
   BiometricPrompt prompt=new BiometricPrompt.Builder(owner).setTitle(enroll?"开启生物识别":"解锁self")
    .setNegativeButton("取消",owner.getMainExecutor(),(d,w)->{}).build();
   prompt.authenticate(new BiometricPrompt.CryptoObject(cipher),new CancellationSignal(),owner.getMainExecutor(),new BiometricPrompt.AuthenticationCallback(){
    public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result){
     try{
      Cipher c=result.getCryptoObject().getCipher();
      if(enroll){
       byte[] enc=c.doFinal(input.getBytes(StandardCharsets.UTF_8));
       prefs.edit().putString("cipher",Base64.encodeToString(enc,2)).putString("iv",Base64.encodeToString(c.getIV(),2)).apply();
       message("已启用生物识别");
      }else{
       byte[] data=c.doFinal(Base64.decode(prefs.getString("cipher",""),0));
       owner.w.evaluateJavascript("window.bioLogin?.('"+Base64.encodeToString(data,2)+"')",null);
      }
     }catch(Exception e){message("请使用本机密码");}
    }
   });
  }catch(Exception e){message("生物识别不可用，请使用本机密码");}
 }
}
