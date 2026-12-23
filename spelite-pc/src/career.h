#pragma once
// Karjera: nauda, pieredze, garāža, dienas uzdevumi, saglabāšana. Bez grafikas.
#include "sim.h"
#include <cstdlib>
#include <ctime>
#include <filesystem>
#include <fstream>
#include <map>
namespace fs = std::filesystem;
struct Swatch { const char* name; uint32_t c; int price; };
constexpr int NPAINT = 13, GOLD = 11, NRIM = 4, NSTRIPE = 6, NNITRO = 5;
inline const Swatch PAINTS[NPAINT] = {{"Rallija sarkana", 0xc20d0a, 0}, {"Koši zila", 0x0b3fc4, 300}, {"Oranža", 0xe85a06, 300}, {"Dzeltena", 0xf0b400, 300}, {"Meža zaļa", 0x0d6b34, 300}, {"Balta", 0xe8e8e4, 300}, {"Melna", 0x101114, 500}, {"Violeta", 0x5a12a8, 500}, {"Rozā", 0xe0247e, 500}, {"Tirkīza", 0x0aa3a0, 500}, {"Latvijas tumšsarkana", 0x6e1423, 800}, {"Zelta", 0xd99a1c, -1}, {"Grafīta", 0x5b6069, 500}};  // -1: tikai par uzvaru
inline const Swatch STRIPEC[6] = {{"Krēmkrāsa", 0xe6dcc4, 0}, {"Balta", 0xffffff, 100}, {"Melna", 0x101114, 100}, {"Sarkana", 0xd01410, 100}, {"Zila", 0x1450d0, 100}, {"Zelta", 0xe0a020, 400}};
inline const char* const STRIPES[NSTRIPE] = {"Bez svītrām", "Divas svītras", "Viena platā", "Sānu svītra", "Sānu vilnis", "Rūtiņas"};
inline const char* const RIMS[NRIM] = {"Rallija", "Pieci spieķi", "Diski", "Smalkie spieķi"};
inline const Swatch RIMC[5] = {{"Krēmkrāsa", 0xe6dcc4, 0}, {"Sudraba", 0xc4c8ce, 150}, {"Melna", 0x17181b, 150}, {"Zelta", 0xd99a1c, 400}, {"Sarkana", 0xc20d0a, 250}};
struct Flame { const char* name; float r, g, b; int price; };
inline const Flame FLAMES[NNITRO] = {{"Zila", 1.f, 1.6f, 3.f, 0}, {"Oranža", 3.f, 1.4f, .5f, 200}, {"Zaļa", .7f, 3.f, .9f, 300}, {"Violeta", 2.1f, .8f, 3.f, 300}, {"Rozā", 3.f, .7f, 1.9f, 300}};
inline const char* const UNAME[NUPG] = {"Dzinējs", "Riepas", "Bremzes", "Nitro", "Piekare", "Bruņas"};
inline const char* const UDESC[NUPG] = {"Ātrāks izrāviens un lielāks ātrums", "Labāka saķere līkumos un uz ledus", "Ātrāk apstājas pirms līkuma", "Pietiek ilgāk un uzpildās ātrāk", "Mīkstākas piezemēšanās, mazāk bojājumu", "Iztur stiprākus triecienus"};
constexpr int UBASE[NUPG] = {600, 500, 350, 400, 400, 450}, UMAX = 5;
enum { T_FLIPS, T_STARS, T_SMASH, T_JUMP, T_DRIFT, T_TOP3, T_HIT, T_SCORE, NTASK };
struct Task { int type, goal, pay; std::string text; };
struct RunResult { Mode mode = M_POINTS; int level = 0, place = 1, cars = 1, score = 0; Stats st; bool wreck = false, bossWin = false; float lap = 0; };
struct PayRow { std::string name; int money; };
struct Payout { std::vector<PayRow> rows; int money = 0, xp = 0, lv0 = 1, lv1 = 1; bool record = false; std::vector<std::string> news; };
struct Career {
  std::map<std::string, float> v; fs::path dir, file; int day = 0;
  float get(const std::string& k, float d = 0) const { auto i = v.find(k); return i == v.end() ? d : i->second; } void set(const std::string& k, float x) { v[k] = x; }
  static std::string K(const char* a, int b) { return std::string(a) + "_" + std::to_string(b); } static std::string K(const char* a, int b, int c) { return K(a, b) + "_" + std::to_string(c); }
  static bool read(const fs::path& p, std::map<std::string, float>& m) { std::ifstream f(p); if (!f) return false; std::string k, t; while (f >> k >> t) { char* e; float x = std::strtof(t.c_str(), &e); if (!*e && std::isfinite(x)) m[k] = x; } return !m.empty(); }
  void load(const fs::path& base, const char* now, const char* old) { std::error_code e; dir = base / now; fs::create_directories(dir, e); file = dir / "iestatijumi.txt"; if (!read(file, v) && !read(dir / "iestatijumi.bak", v)) { std::map<std::string, float> o; if (read(base / old / "iestatijumi.txt", o)) { v = o; v["rek_0"] = v.count("rekords") ? v["rekords"] : 0; if (v.count("laiks")) v["laiks_0"] = v["laiks"]; v["nauda"] = 500; store(); } } fix(); }
  void fix() { money(clampf(get("nauda"), 0, 9.9e6f)); set("xp", clampf(get("xp"), 0, 9.9e6f)); set("ir_0", 1); int a = (int)get("auto"); if (a < 0 || a >= NCAR || !owns(a)) set("auto", 0); for (int c = 0; c < NCAR; c++) for (int u = 0; u < NUPG; u++) if (v.count(K("u", c, u))) set(K("u", c, u), std::floor(clampf(get(K("u", c, u)), 0, UMAX))); }
  static float clampf(float x, float a, float b) { return std::min(b, std::max(a, x)); }
  void store() { if (file.empty()) return; fs::path t = dir / "iestatijumi.tmp"; { std::ofstream f(t); for (auto& [k, x] : v) { char b[48]; snprintf(b, 48, "%.9g", x); f << k << ' ' << b << '\n'; } if (!f.flush()) return; } std::error_code e; fs::copy_file(file, dir / "iestatijumi.bak", fs::copy_options::overwrite_existing, e); fs::rename(t, file, e); if (e) { fs::copy_file(t, file, fs::copy_options::overwrite_existing, e); fs::remove(t, e); } }
  int money() const { return (int)get("nauda"); } void money(float m) { set("nauda", std::floor(m)); } void earn(int m) { money((float)std::max(0, money() + m)); }
  static int need(int lv) { return 500 + 250 * lv; }
  int level(int* into = nullptr) const { int x = (int)get("xp"), l = 1; while (l < 99 && x >= need(l)) x -= need(l++); if (into) *into = x; return l; }
  bool open(int trackId) const { return level() >= LINFO[trackId].unlock; }
  bool owns(int c) const { return c == 0 || get(K("ir", c)) > .5f; } int car() const { return (int)get("auto"); }
  int up(int c, int u) const { return (int)get(K("u", c, u)); } int upPrice(int c, int u) const { int l = up(c, u); return l >= UMAX ? 0 : (int)(UBASE[u] * std::pow(l + 1.f, 1.45f) * (c == 0 ? 1.f : 1.25f)) / 50 * 50; }
  enum Buy { OK, POOR, LOWLEVEL, HAVE };
  Buy buyUp(int c, int u) { if (up(c, u) >= UMAX) return HAVE; int p = upPrice(c, u); if (money() < p) return POOR; earn(-p); set(K("u", c, u), up(c, u) + 1.f); store(); return OK; }
  Buy buyCar(int c) { if (owns(c)) return HAVE; if (level() < CSPEC[c].unlock) return LOWLEVEL; if (money() < CSPEC[c].price) return POOR; earn(-CSPEC[c].price); set(K("ir", c), 1); set("auto", (float)c); store(); return OK; }
  static int lookDef(const std::string& k, int c) { return k == "nr" ? 7 : k == "sv" ? c != 3 : c != 3 ? 0 : k == "kr" ? 12 : k == "dk" ? 2 : 0; }  // rūpnīcas izskats
  // izskats: katrai mašīnai savs; reiz nopirkta krāsa pieder visām
  int look(const char* k, int c) const { return (int)get(K(k, c), (float)lookDef(k, c)); }
  bool hasItem(const std::string& k, int i, int price) const { if (owns(3) && ((k == "kr_ir" && i == 12) || (k == "dk_ir" && i == 2))) return true; return price == 0 || get(k + "_" + std::to_string(i)) > .5f; }
  Buy buyItem(const char* k, int i, int price) { if (hasItem(k, i, price)) return HAVE; if (price < 0) return LOWLEVEL; if (money() < price) return POOR; earn(-price); set(K(k, i), 1); store(); return OK; }
  // dienas uzdevumi
  static int today() { std::time_t t = std::time(nullptr); std::tm l{}; if (auto* p = std::localtime(&t)) l = *p; return (l.tm_year + 1900) * 10000 + (l.tm_mon + 1) * 100 + l.tm_mday; }
  Task task(int i) const { uint32_t h = (uint32_t)day * 2654435761u; h ^= h >> 15; int a = h % NTASK, b = (a + 1 + (h >> 8) % (NTASK - 1)) % NTASK, t = i ? b : a, k = (h >> (12 + i * 4)) % 3, lv = level(); auto N = [](int n) { return std::to_string(n); };
    switch (t) { case T_FLIPS: { int g = 2 + k; return {t, g, 250 + g * 100, "Uztaisi " + N(g) + " salto"}; } case T_STARS: { int g = 6 + k * 3; return {t, g, 300 + g * 25, "Savāc " + N(g) + " zvaigznes"}; } case T_SMASH: { int g = 40 + k * 20; return {t, g, 250 + g * 5, "Sasit " + N(g) + " priekšmetus"}; } case T_JUMP: { int g = 40 + k * 10; return {t, g, 100 + g * 10, "Aizlido " + N(g) + " metrus vienā lēcienā"}; }
      case T_DRIFT: { int g = 1000 + k * 500; return {t, g, 200 + g / 4, "Savāc " + N(g) + " drifta punktus"}; } case T_TOP3: { int g = 1 + (k > 1); return {t, g, 350 + g * 200, g > 1 ? "Divreiz tiec sacīkšu trijniekā" : "Tiec sacīkšu trijniekā"}; } case T_HIT: { int g = 1 + k; return {t, g, 250 + g * 200, g > 1 ? "Izsit no trases " + N(g) + " pretiniekus" : "Izsit no trases pretinieku"}; } default: { int g = 6000 + k * 2000 + std::min(lv, 10) * 500; return {t, g, 300 + g / 20, "Nopelni " + N(g) + " punktus vienā braucienā"}; } } }
  void newDay(int d) { if (day == d) return; day = d; if ((int)get("diena_a") != d / 10000 || (int)get("diena_b") != d % 10000) { set("diena_a", (float)(d / 10000)); set("diena_b", (float)(d % 10000)); for (int i = 0; i < 2; i++) { set(K("uzd", i), 0); set(K("uzdok", i), 0); } store(); } }
  float taskNow(int i) const { return get(K("uzd", i)); } bool taskDone(int i) const { return get(K("uzdok", i)) > .5f; }
  Payout pay(const RunResult& r) {
    Payout p; p.lv0 = level(); auto row = [&](const std::string& n, float m) { int q = (int)(m / 5) * 5; if (q > 0) { p.rows.push_back({n, q}); p.money += q; } }; static const int PR[6] = {1500, 1000, 700, 450, 300, 200}; float k = 1 + .35f * r.level;
    if (r.mode == M_RACE && r.cars > 1 && !r.wreck) { row(std::to_string(r.place) + ". vieta", PR[std::min(5, r.place - 1)] * k); p.xp += 700 / r.place + 150; int b = (int)get(K("vieta", r.level), 9); if (r.place < b) set(K("vieta", r.level), (float)r.place); if (b > 3 && r.place <= 3) p.news.push_back(std::string("Tagad vari izaicināt bosu: ") + LINFO[r.level].boss); }
    if (r.mode == M_POINTS) { row("Punkti", r.score / 25.f); auto key = K("rek", r.level); if (r.score > get(key)) { p.record = true; set(key, (float)r.score); if (r.level == 0) set("rekords", (float)r.score); } }
    if (r.mode == M_RACE && r.cars == 1 && r.lap > 0) row("Pabeigts laika brauciens", 200 * k);
    if (r.mode == M_BOSS && !r.wreck) { if (r.bossWin) { row("Boss uzvarēts", 2500 * k); p.xp += 900; if (get(K("boss", r.level)) < .5f) { set(K("boss", r.level), 1); int c = r.level + 1; if (c < NCAR) { if (owns(c)) row("Boss atpērkas (mašīna tev jau ir)", 5000); else { set(K("ir", c), 1); p.news.push_back(std::string("Tava jaunā mašīna: ") + CSPEC[c].name + "!"); } } else { set(K("kr_ir", GOLD), 1); row("Čempiona balva", 25000); p.news.push_back("Atslēgta zelta krāsa!"); } } } else p.xp += 100; }
    row("Tālākais lēciens", r.st.bestJump * 4); row("Salto", r.st.flips * 120.f); row("Zvaigznes", r.st.stars * 40.f); row("Sasisti priekšmeti", r.st.smashed * 6.f); row("Drifts", r.st.drift / 12); row("Izsisti pretinieki", r.st.takedowns * 200.f); p.xp += r.score / 14;
    if (r.st.bestJump > get("leciens")) set("leciens", r.st.bestJump);
    float add[NTASK] = {}; add[T_FLIPS] = (float)r.st.flips; add[T_STARS] = (float)r.st.stars; add[T_SMASH] = (float)r.st.smashed; add[T_DRIFT] = r.st.drift; add[T_TOP3] = r.mode == M_RACE && r.cars > 1 && !r.wreck && r.place <= 3; add[T_HIT] = (float)r.st.takedowns;
    for (int i = 0; i < 2; i++) { auto t = task(i); if (taskDone(i)) continue; float n = t.type == T_JUMP ? std::max(taskNow(i), r.st.bestJump) : t.type == T_SCORE ? std::max(taskNow(i), (float)r.score) : taskNow(i) + add[t.type]; set(K("uzd", i), std::min(n, (float)t.goal)); if (n >= t.goal) { set(K("uzdok", i), 1); row("Dienas uzdevums", (float)t.pay); p.xp += 200; p.news.push_back("Dienas uzdevums izpildīts: " + t.text); } }
    earn(p.money); set("xp", get("xp") + p.xp); p.lv1 = level(); for (int l = p.lv0 + 1; l <= p.lv1; l++) { for (auto& t : LINFO) if (t.unlock == l) p.news.push_back(std::string("Atslēgta trase: ") + t.name); for (int c = 1; c < NCAR; c++) if (CSPEC[c].unlock == l && !owns(c)) p.news.push_back(std::string("Garāžā var pirkt: ") + CSPEC[c].name); } store(); return p; }
};
