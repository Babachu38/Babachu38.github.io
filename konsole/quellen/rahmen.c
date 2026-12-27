/* Rahmen um einen libretro-Kern: ein Bild rechnen, Ton sammeln, Zustände sichern
   und ein Ringpuffer mit XOR-Unterschieden zum Zurückspulen. Eine Datei für beide Kerne. */
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#include <stdarg.h>
#include <stdio.h>
#include "libretro.h"
#define RAUS(n) __attribute__((export_name(#n), used)) n

static uint32_t bild[1024 * 512];              /* RGBA, wie es der Browser haben will */
static unsigned bild_b, bild_h, format = RETRO_PIXEL_FORMAT_0RGB1555, neu_bild;
static int16_t ton[2 * 16384]; static unsigned ton_n;
static unsigned tasten[4]; static int ohne_bild;
static struct retro_system_av_info av; static float seite;
static const char *optionen[][2] = {
#ifdef KERN_NES
  {"fceumm_overscan_v_top", "8"}, {"fceumm_overscan_v_bottom", "8"}, {"fceumm_overscan_h_left", "0"}, {"fceumm_overscan_h_right", "0"},
  {"fceumm_sndquality", "High"}, {"fceumm_sndstereodelay", "disabled"}, {"fceumm_region", "Auto"}, {"fceumm_palette", "default"}, {"fceumm_aspect", "8:7 PAR"},
#else
  {"snes9x_region", "auto"}, {"snes9x_aspect", "4:3"}, {"snes9x_overscan", "enabled"}, {"snes9x_hires_blend", "disabled"},
  {"snes9x_audio_interpolation", "gaussian"}, {"snes9x_up_down_allowed", "disabled"}, {"snes9x_block_invalid_vram_access", "enabled"},
#endif
  {0, 0}};

static void nichts(enum retro_log_level l, const char *f, ...) { (void)l; (void)f; }
static bool umgebung(unsigned was, void *d) {
  switch (was) {
    case RETRO_ENVIRONMENT_GET_CAN_DUPE: *(bool *)d = true; return true;
    case RETRO_ENVIRONMENT_SET_PIXEL_FORMAT: format = *(const enum retro_pixel_format *)d; return true;
    case RETRO_ENVIRONMENT_GET_SYSTEM_DIRECTORY: case RETRO_ENVIRONMENT_GET_SAVE_DIRECTORY: *(const char **)d = "/"; return true;
    case RETRO_ENVIRONMENT_GET_LOG_INTERFACE: ((struct retro_log_callback *)d)->log = nichts; return true;
    case RETRO_ENVIRONMENT_GET_VARIABLE_UPDATE: *(bool *)d = false; return true;
    case RETRO_ENVIRONMENT_GET_VARIABLE: { struct retro_variable *v = d; v->value = 0;
      for (int i = 0; optionen[i][0]; i++) if (!strcmp(optionen[i][0], v->key)) { v->value = optionen[i][1]; return true; } return false; }
    case RETRO_ENVIRONMENT_SET_GEOMETRY: seite = ((struct retro_game_geometry *)d)->aspect_ratio; return true;
    case RETRO_ENVIRONMENT_SET_SYSTEM_AV_INFO: av = *(struct retro_system_av_info *)d; seite = av.geometry.aspect_ratio; return true;
    case RETRO_ENVIRONMENT_GET_INPUT_BITMASKS: return true;
    case RETRO_ENVIRONMENT_GET_AUDIO_VIDEO_ENABLE: *(int *)d = ohne_bild ? 2 : 3; return true;
    default: return false;
  }
}
static void video(const void *p, unsigned b, unsigned h, size_t zeile) {
  if (!p || ohne_bild) return;
  if (b > 1024) b = 1024; if (h > 512) h = 512;
  bild_b = b; bild_h = h; neu_bild = 1;
  for (unsigned y = 0; y < h; y++) {
    uint32_t *z = bild + y * b;
    if (format == RETRO_PIXEL_FORMAT_XRGB8888) { const uint32_t *q = (const uint32_t *)((const uint8_t *)p + y * zeile);
      for (unsigned x = 0; x < b; x++) { uint32_t c = q[x]; z[x] = 0xff000000u | (c & 0xff00) | (c >> 16 & 0xff) | (c & 0xff) << 16; }
    } else { const uint16_t *q = (const uint16_t *)((const uint8_t *)p + y * zeile);
      if (format == RETRO_PIXEL_FORMAT_RGB565) for (unsigned x = 0; x < b; x++) { uint32_t c = q[x], r = c >> 11, g = c >> 5 & 63, l = c & 31; z[x] = 0xff000000u | (l << 3 | l >> 2) << 16 | (g << 2 | g >> 4) << 8 | (r << 3 | r >> 2); }
      else for (unsigned x = 0; x < b; x++) { uint32_t c = q[x], r = c >> 10 & 31, g = c >> 5 & 31, l = c & 31; z[x] = 0xff000000u | (l << 3 | l >> 2) << 16 | (g << 3 | g >> 2) << 8 | (r << 3 | r >> 2); } }
  }
}
static size_t tonstapel(const int16_t *d, size_t n) { size_t p = 16384 - ton_n, m = n < p ? n : p; memcpy(ton + 2 * ton_n, d, m * 4); ton_n += m; return n; }
static void tonprobe(int16_t l, int16_t r) { int16_t d[2] = {l, r}; tonstapel(d, 1); }
static void abfragen(void) {}
static int16_t eingabe(unsigned p, unsigned g, unsigned i, unsigned id) { (void)i;
  if (p > 3 || (g & 255) != RETRO_DEVICE_JOYPAD) return 0;
  return id == RETRO_DEVICE_ID_JOYPAD_MASK ? (int16_t)tasten[p] : tasten[p] >> id & 1; }

int RAUS(kern_laden)(uint8_t *rom, unsigned n, int nes) {
  static char pfad[32]; snprintf(pfad, sizeof pfad, "/spiel.%s", nes ? "nes" : "sfc");
  retro_set_environment(umgebung); retro_init();
  retro_set_video_refresh(video); retro_set_audio_sample(tonprobe); retro_set_audio_sample_batch(tonstapel); retro_set_input_poll(abfragen); retro_set_input_state(eingabe);
  struct retro_game_info info = {pfad, rom, n, 0};
  if (!retro_load_game(&info)) return 0;
  retro_get_system_av_info(&av); if (!(seite > 0)) seite = av.geometry.aspect_ratio;
  retro_set_controller_port_device(0, RETRO_DEVICE_JOYPAD); retro_set_controller_port_device(1, RETRO_DEVICE_JOYPAD);
  return 1;
}
uint8_t *RAUS(speicher_holen)(unsigned n) { return malloc(n); }
void RAUS(speicher_frei)(void *p) { free(p); }
void RAUS(kern_bild)(unsigned a, unsigned b, int still) { tasten[0] = a; tasten[1] = b; ohne_bild = still; ton_n = 0; neu_bild = 0; retro_run(); ohne_bild = 0; }
void RAUS(kern_neustart)(void) { retro_reset(); }
uint32_t *RAUS(bild_ort)(void) { return bild; }
unsigned RAUS(bild_breite)(void) { return bild_b; }
unsigned RAUS(bild_hoehe)(void) { return bild_h; }
int16_t *RAUS(ton_ort)(void) { return ton; }
unsigned RAUS(ton_laenge)(void) { return ton_n; }
double RAUS(kern_takt)(void) { return av.timing.fps; }
double RAUS(kern_rate)(void) { return av.timing.sample_rate; }
double RAUS(kern_seite)(void) { return seite; }
void *RAUS(batterie_ort)(void) { return retro_get_memory_data(RETRO_MEMORY_SAVE_RAM); }
unsigned RAUS(batterie_groesse)(void) { return retro_get_memory_size(RETRO_MEMORY_SAVE_RAM); }
unsigned RAUS(zustand_groesse)(void) { return retro_serialize_size(); }
int RAUS(zustand_sichern)(void *p, unsigned n) { return retro_serialize(p, n); }
int RAUS(zustand_laden)(const void *p, unsigned n) { return retro_unserialize(p, n); }

/* ---------- Zurückspulen ----------
   jetzt = Zustand an der Stelle „ort“. Zwischen zwei Nachbarn liegt ein Paket aus (überspringen<<12 | länge) + XOR-Wörtern.
   Weil XOR in beide Richtungen gilt, geht es mit demselben Paket zurück und wieder vor. */
#define MAX_PAKETE 65536
static uint32_t *ring, *jetzt, *neu; static uint32_t ring_w, worte, bytes;   /* ring_w, worte: in 32-Bit-Wörtern */
static uint32_t anfang[MAX_PAKETE], laenge[MAX_PAKETE], gedrueckt[MAX_PAKETE][2];
static uint32_t erster, letzter, ort, schreib;                                /* laufende Nummern, [erster, letzter) */
#define NR(i) ((i) & (MAX_PAKETE - 1))

int RAUS(rueck_start)(unsigned megabyte) {
  bytes = retro_serialize_size(); worte = (bytes + 3) / 4; ring_w = megabyte * 262144u;
  free(ring); free(jetzt); free(neu);
  ring = malloc(ring_w * 4ul); jetzt = calloc(worte, 4); neu = calloc(worte, 4);
  erster = letzter = ort = schreib = 0;
  return ring && jetzt && neu && retro_serialize(jetzt, bytes);
}
void RAUS(rueck_leer)(void) { erster = letzter = ort = schreib = 0; retro_serialize(jetzt, bytes); }
/* nach jedem gespielten Bild; wirft alles weg, was nach „ort“ lag */
void RAUS(rueck_merken)(void) {
  if (ort != letzter) { letzter = ort; schreib = ort > erster ? anfang[NR(ort - 1)] + laenge[NR(ort - 1)] : 0; }
  retro_serialize(neu, bytes);
  uint32_t platz = worte + worte / 2 + 16;                                    /* schlimmster Fall */
  if (schreib + platz > ring_w) schreib = 0;
  /* Pakete räumen, die in [schreib, schreib+platz) liegen */
  while (erster < letzter) { uint32_t a = anfang[NR(erster)], e = a + laenge[NR(erster)]; if ((a < schreib + platz && e > schreib) || letzter - erster >= MAX_PAKETE - 2) erster++; else break; }
  uint32_t *z = ring + schreib, *z0 = z, i = 0, vor = 0;
  while (i < worte) {
    while (i + 4 <= worte && *(uint64_t *)(jetzt + i) == *(uint64_t *)(neu + i) && *(uint64_t *)(jetzt + i + 2) == *(uint64_t *)(neu + i + 2)) i += 4;
    while (i < worte && jetzt[i] == neu[i]) i++;
    if (i >= worte) break;
    uint32_t s = i, *kopf = z++;
    while (i < worte && i - s < 4095 && (jetzt[i] != neu[i] || (i + 1 < worte && jetzt[i + 1] != neu[i + 1]))) { *z++ = jetzt[i] ^ neu[i]; i++; }
    *kopf = (s - vor) << 12 | (i - s); vor = i;
  }
  anfang[NR(letzter)] = schreib; laenge[NR(letzter)] = z - z0; gedrueckt[NR(letzter)][0] = tasten[0]; gedrueckt[NR(letzter)][1] = tasten[1]; schreib += z - z0; letzter++; ort = letzter;
  uint32_t *t = jetzt; jetzt = neu; neu = t;
}
static void anwenden(uint32_t nr) { uint32_t *p = ring + anfang[NR(nr)], *e = p + laenge[NR(nr)], *j = jetzt;
  while (p < e) { uint32_t k = *p++, n = k & 4095; j += k >> 12; while (n--) *j++ ^= *p++; } }
unsigned RAUS(rueck_anzahl)(void) { return letzter - erster; }                /* so viele Bilder zurück geht es insgesamt */
unsigned RAUS(rueck_ort)(void) { return ort - erster; }
/* zu Bild „ziel“ (0 … anzahl) springen und es zeichnen; zeichnen heißt: Zustand davor laden und ein Bild rechnen */
unsigned RAUS(rueck_zu)(unsigned ziel, int zeigen) {
  uint32_t z = erster + ziel; if (z > letzter) z = letzter;
  while (ort > z) anwenden(--ort);
  while (ort < z) anwenden(ort++);
  ton_n = 0; neu_bild = 0;
  if (zeigen && ort > erster) {
    anwenden(ort - 1); int ok = retro_unserialize(jetzt, bytes); anwenden(ort - 1);
    if (ok) { tasten[0] = gedrueckt[NR(ort - 1)][0]; tasten[1] = gedrueckt[NR(ort - 1)][1]; retro_run(); }
  }
  return ort - erster;
}
/* Spiel wirklich auf diese Stelle setzen (vor dem Weiterspielen) */
int RAUS(rueck_weiter)(void) { return retro_unserialize(jetzt, bytes); }
unsigned RAUS(rueck_belegt)(void) { uint32_t s = 0; for (uint32_t i = erster; i < letzter; i++) s += laenge[NR(i)]; return s * 4; }
