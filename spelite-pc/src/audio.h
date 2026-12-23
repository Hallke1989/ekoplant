#pragma once
#include <atomic>
#include <mutex>
#include <vector>
// Visa skaņa tiek sintezēta reāllaikā.
class Audio {
public:
  bool init(bool device = true); void close(); void render(float* out, int frames);
  std::atomic<float> volume{.8f}, speed{0}, gas{0}, slip{0}, road{1}, air{0}, boost{0}, engine{0}, crowd{0}, slow{1}, muffle{0}, musicVol{.6f}, rival{0}, rivalD{0}, siren{0}; std::atomic<int> music{0};  // 0 klusums, 1 izvēlne, 2.. trases
  void crash(float k), knock(float k = .5f), boom(float k = 1), thud(float k), wood(), notes(std::initializer_list<float> f, float vol = .22f), click();
private:
  struct V { int kind; float t, dur, f0, f1, vol, q, rev, pan; float ph = 0, a = 0, b = 0; }; void add(V v); std::mutex mx; std::vector<V> in, vs; void* dev = nullptr; struct S; S* s = nullptr;
};
