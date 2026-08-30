// Example only: adapt pins/library to your RFID reader and door relay.
// Sends UID to DPN Executive Control System API.
#include <WiFi.h>
#include <HTTPClient.h>
const char* ssid = "YOUR_WIFI";
const char* pass = "YOUR_WIFI_PASSWORD";
const char* api = "http://YOUR_SERVER_IP:8080/api/rfid/scan";
const char* bearer = "Bearer PASTE_OPERATOR_TOKEN_HERE";
int doorId = 1;
void setup(){ Serial.begin(115200); WiFi.begin(ssid, pass); while(WiFi.status()!=WL_CONNECTED){delay(500); Serial.print(".");}}
void loop(){
  String uid = "TEST-CARD-UID"; // Replace with actual RFID reader UID.
  HTTPClient http; http.begin(api); http.addHeader("Content-Type","application/json"); http.addHeader("Authorization", bearer);
  String body = "{\"card_uid\":\"" + uid + "\",\"door_id\":" + String(doorId) + ",\"event\":\"scan\"}";
  int code = http.POST(body); Serial.println(code); Serial.println(http.getString()); http.end(); delay(10000);
}
