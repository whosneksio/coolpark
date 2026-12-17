#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>
#include <SPI.h>
#include <TFT_eSPI.h>
#include <XPT2046_Touchscreen.h>


const char* WIFI_SSID   = "ssid";
const char* WIFI_PASS   = "password";

const char* SERVER_URL  = "https://.trycloudflare.com";   // bez ukosnika na koncu
const char* HEALTH_PATH = "/api/healthcheck";

const char* SPOT_ID     = "1";


#define POLL_SPOT   1        
#define POLL_MS     5000

#define BACKLIGHT   21

#define LED_R       4
#define LED_G       16
#define LED_B       17

#define TOUCH_CS    33
#define TOUCH_IRQ   36
#define TOUCH_MOSI  32
#define TOUCH_MISO  39
#define TOUCH_CLK   25

#define BAR_H       32  // było 28 sprawdzenie
#define CARD_X      8
#define CARD_Y      36
#define CARD_W      304
#define CARD_H      140
#define BTN_X       8
#define BTN_Y       184
#define BTN_W       304
#define BTN_H       48

enum SpotStatus : int8_t { S_FREE = 0, S_OCCUPIED = 1, S_UNKNOWN = 2 };

TFT_eSPI tft = TFT_eSPI();
SPIClass touchSPI(VSPI);
XPT2046_Touchscreen ts(TOUCH_CS, TOUCH_IRQ);

SpotStatus spot            = S_UNKNOWN;   
String     spotLabel       = "?";         
String     lotName         = "";          
String     lotLocation     = "";          
bool       spotDirty       = true;        
int8_t     ledShown        = -1;
int8_t     shownWifi       = -1;
bool       showingResponse = false;

unsigned long lastPoll    = 0;
unsigned long lastTouch   = 0;
unsigned long lastWifiTry = 0;

const char* statusLabel(SpotStatus s) {
  switch (s) {
    case S_FREE:     return "FREE";
    case S_OCCUPIED: return "TAKEN";
    default:         return "?";
  }
}

uint16_t screenColor(SpotStatus s) {
  switch (s) {
    case S_FREE:     return tft.color565(0, 150, 60);
    case S_OCCUPIED: return tft.color565(200, 30, 30);
    default:         return tft.color565(90, 90, 90);
  }
}

void setLed(SpotStatus s) {
  bool r = false, g = false;
  switch (s) {
    case S_FREE:     g = true; break;   
    case S_OCCUPIED: r = true; break;   
    default: break;                     
  }
  digitalWrite(LED_R, r ? LOW : HIGH);
  digitalWrite(LED_G, g ? LOW : HIGH);
  digitalWrite(LED_B, HIGH);
}

void drawStatusBar() {
  uint16_t bg = tft.color565(30, 30, 60);
  tft.fillRect(0, 0, 320, BAR_H, bg);
  tft.setTextSize(1);
  tft.setTextColor(TFT_WHITE, bg);
  tft.drawString("CP", 8, 6, 4);

  bool wifiOk = (WiFi.status() == WL_CONNECTED);
  tft.setTextColor(wifiOk ? TFT_GREEN : TFT_RED, bg);
  tft.drawRightString(wifiOk ? "WiFi OK" : "No WiFi", 312, 8, 2);
}

void drawSpot() {
  uint16_t c = screenColor(spot);
  tft.fillRoundRect(CARD_X, CARD_Y, CARD_W, CARD_H, 12, c);
  tft.drawRoundRect(CARD_X, CARD_Y, CARD_W, CARD_H, 12, TFT_WHITE);
  tft.setTextColor(TFT_WHITE, c);

  String name = "SPOT " + spotLabel;
  int cx = CARD_X + CARD_W / 2;

  tft.setTextSize(2);
  tft.drawCentreString(name, cx, CARD_Y + 8, 4);
  tft.drawCentreString(statusLabel(spot), cx, CARD_Y + 62, 4);
  tft.setTextSize(1);

  String info = lotName;
  if (lotLocation.length() > 0) {
    if (info.length() > 0) info += " - ";
    info += lotLocation;
  }
  if (info.length() > 0) {
    tft.drawCentreString(info, cx, CARD_Y + 116, 2);
  }
}

void drawButton(const char* label) {
  uint16_t c = tft.color565(40, 90, 200);
  tft.fillRoundRect(BTN_X, BTN_Y, BTN_W, BTN_H, 10, c);
  tft.drawRoundRect(BTN_X, BTN_Y, BTN_W, BTN_H, 10, TFT_WHITE);
  tft.setTextSize(1);
  tft.setTextColor(TFT_WHITE, c);
  tft.drawCentreString(label, BTN_X + BTN_W / 2, BTN_Y + 11, 4);
}

void drawResponse(const String& text) {
  const int MAX_ROWS  = 7;
  const int MAX_CHARS = 34;
  const int LINE_H    = 17;

  uint16_t bg = tft.color565(15, 15, 25);
  tft.fillRoundRect(CARD_X, CARD_Y, CARD_W, CARD_H, 12, bg);
  tft.drawRoundRect(CARD_X, CARD_Y, CARD_W, CARD_H, 12, TFT_WHITE);
  tft.setTextSize(1);
  tft.setTextColor(TFT_GREEN, bg);

  int x = CARD_X + 10;
  int y = CARD_Y + 8;
  int row = 0;
  int start = 0;

  while (start <= (int)text.length() && row < MAX_ROWS) {
    int nl = text.indexOf('\n', start);
    String line = (nl < 0) ? text.substring(start) : text.substring(start, nl);

    do {
      String chunk = line.substring(0, MAX_CHARS);
      tft.drawString(chunk, x, y + row * LINE_H, 2);
      line = line.substring(chunk.length());
      row++;
    } while (line.length() > 0 && row < MAX_ROWS);

    if (nl < 0) break;
    start = nl + 1;
  }
}

void refreshDisplayAndLed() {
  if (ledShown != (int8_t)spot) {
    setLed(spot);
    ledShown = (int8_t)spot;
  }
  if (!showingResponse && spotDirty) {
    drawSpot();
    spotDirty = false;
  }

  int8_t w = (WiFi.status() == WL_CONNECTED) ? 1 : 0;
  if (w != shownWifi) {
    drawStatusBar();
    shownWifi = w;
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

void showHealthResponse() {
  String body;
  int code = httpGet(HEALTH_PATH, body);
  Serial.printf("GET %s -> %d\n", HEALTH_PATH, code);

  String text;
  if (code > 0 && body.length() > 0) {
    JsonDocument doc;
    if (deserializeJson(doc, body) == DeserializationError::Ok) {
      serializeJsonPretty(doc, text);
    } else {
      text = body;
    }
  } else {
    text = "Request failed (code " + String(code) + ")";
  }

  Serial.println(text);
  drawResponse(text);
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
  String newLabel    = String(s["label"] | "?");
  String newLot      = String(s["parkingMap"]["name"] | "");
  String newLoc      = String(s["parkingMap"]["location"] | "");

  if (newSpot != spot || newLabel != spotLabel || newLot != lotName || newLoc != lotLocation) {
    spot        = newSpot;
    spotLabel   = newLabel;
    lotName     = newLot;
    lotLocation = newLoc;
    spotDirty   = true;
  }
}

void handleTouch() {
  if (!ts.tirqTouched() || !ts.touched()) return;

  unsigned long now = millis();
  if (now - lastTouch < 600) return;         
  lastTouch = now;

  TS_Point p = ts.getPoint();
  int tx = constrain(map(p.x, 200, 3700, 0, 320), 0, 319);
  int ty = constrain(map(p.y, 240, 3800, 0, 240), 0, 239);

  bool onButton = tx >= BTN_X && tx < BTN_X + BTN_W &&
                  ty >= BTN_Y && ty < BTN_Y + BTN_H;
  if (!onButton) return;

  if (showingResponse) {
    showingResponse = false;
    spotDirty = true;                        
    drawButton("CHECK HEALTH");
  } else {
    drawButton("LOADING...");
    showHealthResponse();
    showingResponse = true;
    drawButton("BACK");
  }
}

void colorTest() {
  const uint16_t colors[] = { TFT_RED};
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
  touchSPI.begin(TOUCH_CLK, TOUCH_MISO, TOUCH_MOSI, TOUCH_CS);
  ts.begin(touchSPI);
  ts.setRotation(1);

  drawButton("CHECK HEALTH");
  connectWifi();
  refreshDisplayAndLed();
  
}

void loop() {
  unsigned long now = millis();

  handleTouch();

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
