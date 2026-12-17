#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>
#include <TFT_eSPI.h>


const char* WIFI_SSID = "ssid";
const char* WIFI_PASS = "haslo";

const char* SERVER_URL = ".trycloudflare.com";  // bez ukosnika na koncu

const char* SPOT_ID = "1";


#define POLL_SPOT 1
#define POLL_MS 5000

#define BACKLIGHT 21

#define LED_R 4
#define LED_G 16
#define LED_B 17

#define CARD_X 0
#define CARD_Y 0
#define CARD_W 320
#define CARD_H 240

enum SpotStatus : int8_t { S_FREE = 0,
                           S_OCCUPIED = 1,
                           S_UNKNOWN = 2 };

TFT_eSPI tft = TFT_eSPI();

SpotStatus spot = S_UNKNOWN;
String spotLabel = "?";
String lotName = "";
String lotLocation = "";
bool spotDirty = true;
int8_t ledShown = -1;
int8_t shownWifi = -1;

unsigned long lastPoll = 0;
unsigned long lastWifiTry = 0;

const char* statusLabel(SpotStatus s) {
  switch (s) {
    case S_FREE: return "FREE";
    case S_OCCUPIED: return "TAKEN";
    default: return "?";
  }
}

uint16_t screenColor(SpotStatus s) {
  switch (s) {
    case S_FREE: return tft.color565(0, 150, 60);
    case S_OCCUPIED: return tft.color565(200, 30, 30);
    default: return tft.color565(90, 90, 90);
  }
}

void setLed(SpotStatus s) {
  bool r = false, g = false;
  switch (s) {
    case S_FREE: g = true; break;
    case S_OCCUPIED: r = true; break;
    default: break;
  }
  digitalWrite(LED_R, r ? LOW : HIGH);
  digitalWrite(LED_G, g ? LOW : HIGH);
  digitalWrite(LED_B, HIGH);
}

void drawSpot() {
  uint16_t c = screenColor(spot);
  tft.fillRect(CARD_X, CARD_Y, CARD_W, CARD_H, c);
  tft.setTextColor(TFT_WHITE, c);

  String name = "SPOT " + spotLabel;
  int cx = CARD_X + CARD_W / 2;

  tft.setTextSize(2);
  tft.drawCentreString(name, cx, CARD_Y + 40, 4);
  tft.drawCentreString(statusLabel(spot), cx, CARD_Y + 120, 4);
  tft.setTextSize(1);

  String info = lotName;
  if (lotLocation.length() > 0) {
    if (info.length() > 0) info += " - ";
    info += lotLocation;
  }
  if (info.length() > 0) {
    tft.drawCentreString(info, cx, CARD_Y + 200, 2);
  }

  if (WiFi.status() != WL_CONNECTED) {
    tft.drawRightString("No WiFi", 312, 8, 2);
  }
}

void refreshDisplayAndLed() {
  if (ledShown != (int8_t)spot) {
    setLed(spot);
    ledShown = (int8_t)spot;
  }
  int8_t w = (WiFi.status() == WL_CONNECTED) ? 1 : 0;
  if (w != shownWifi) {
    shownWifi = w;
    spotDirty = true;
  }

  if (spotDirty) {
    drawSpot();
    spotDirty = false;
  }
}

void connectWifi() {
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  lastWifiTry = millis();
}


int httpGet(const String& path, String& body) {
  if (WiFi.status() != WL_CONNECTED) return -1;

  WiFiClientSecure client;
  client.setInsecure();

  HTTPClient http;
  http.setTimeout(8000);
  if (!http.begin(client, String(SERVER_URL) + path)) return -2;


  int code = http.GET();
  if (code > 0) body = http.getString();
  http.end();
  return code;
}

void fetchSpot() {
  String body;
  String path = String("/api/spots/") + SPOT_ID;
  int code = httpGet(path, body);
  if (code != 200) {
    Serial.printf("GET %s -> %d\n", path.c_str(), code);
    Serial.println(body);
    return;
  }
  Serial.printf("GET %s -> 200\n%s\n", path.c_str(), body.c_str());

  JsonDocument doc;
  if (deserializeJson(doc, body) != DeserializationError::Ok) {
    Serial.println("Spot JSON parse error");
    return;
  }

  JsonObject s = doc["spot"];
  if (s.isNull() || !s["isAvailable"].is<bool>()) {
    Serial.println("Unexpected spot JSON shape");
    return;
  }

  SpotStatus newSpot = s["isAvailable"].as<bool>() ? S_FREE : S_OCCUPIED;
  String newLabel = String(s["label"] | "?");
  String newLot = String(s["parkingMap"]["name"] | "");
  String newLoc = String(s["parkingMap"]["location"] | "");

  if (newSpot != spot || newLabel != spotLabel || newLot != lotName || newLoc != lotLocation) {
    spot = newSpot;
    spotLabel = newLabel;
    lotName = newLot;
    lotLocation = newLoc;
    spotDirty = true;
  }
}

void colorTest() {
  const uint16_t colors[] = { TFT_RED };
  // , TFT_YELLOW, TFT_GREEN, TFT_BLUE, TFT_WHITE
  for (uint16_t c : colors) {
    tft.fillScreen(c);
    delay(700);
  }
  tft.fillScreen(TFT_BLACK);
}

void setup() {
  Serial.begin(115200);

  pinMode(BACKLIGHT, OUTPUT);
  digitalWrite(BACKLIGHT, HIGH);

  pinMode(LED_R, OUTPUT);
  pinMode(LED_G, OUTPUT);
  pinMode(LED_B, OUTPUT);
  setLed(S_UNKNOWN);

  tft.init();
  tft.setRotation(1);
  tft.fillScreen(TFT_BLACK);
  // colorTest();

  connectWifi();
  refreshDisplayAndLed();
}

void loop() {
  unsigned long now = millis();

  if (WiFi.status() != WL_CONNECTED) {
    if (now - lastWifiTry > 10000) {
      WiFi.disconnect();
      connectWifi();
    }
  }
#if POLL_SPOT
  else if (now - lastPoll >= POLL_MS) {
    lastPoll = now;
    fetchSpot();
  }
#endif

  refreshDisplayAndLed();
}
