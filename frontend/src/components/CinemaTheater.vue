<template>
  <section class="chapter chapter-animate" id="cinema" aria-labelledby="cinemaTitle">
    <div class="section-head">
      <div>
        <div class="eyebrow">
          <i class="sq"></i>
          <span>{{ tr('Interactive Demo Cinema · Narrated Walkthrough · Zero-Mock Loop', '实机演示影院 · 女声双语字幕 · 零模拟闭环') }}</span>
        </div>
        <h2 id="cinemaTitle">{{ tr('Watch the full zero-mock BSC 97 launch in motion.', '3 分钟看懂隐私认购、FHE 治理与实网原子发射。') }}</h2>
      </div>
      <div class="arena-btn-group">
        <button type="button" class="btn primary" id="cinema-play-btn" @click="togglePlay">
          {{ playing ? tr('⏸ Pause Film', '⏸ 暂停影片') : tr('▶ Play Film', '▶ 播放影片') }}
        </button>
        <button type="button" class="btn" id="cinema-mute-btn" @click="toggleMute">
          {{ muted ? tr('🔇 Unmute Voiceover', '🔇 开启女声解说') : tr('🔊 Mute Audio', '🔊 静音解说') }}
        </button>
      </div>
    </div>

    <div class="glass-frame cinema-frame">
      <video
        ref="videoEl"
        id="demo-cinema-video"
        class="cinema-video"
        controls
        playsinline
        preload="metadata"
        poster="/media/cinema-poster.jpg"
        @play="playing = true"
        @pause="playing = false"
        @timeupdate="onTimeUpdate"
      >
        <source src="/media/foglaunch-cinema.mp4" type="video/mp4">
      </video>
    </div>

    <div class="cinema-chapters" role="group" aria-label="Demo film chapters">
      <button
        v-for="(c, idx) in chapters"
        :key="c.code"
        type="button"
        class="chapter-chip"
        :aria-pressed="String(activeChapter === idx)"
        @click="seekTo(c.seek, idx)"
      >
        <em>{{ c.code }}</em>
        <span>{{ fogStore.cn ? c.zh : c.en }}</span>
      </button>
    </div>
  </section>
</template>

<script setup>
import { ref } from 'vue';
import { fogStore, showToast, tr } from '../lib/protocol.js';

const videoEl = ref(null);
const playing = ref(false);
const muted = ref(false);
const activeChapter = ref(0);

const chapters = [
  { code: '01', seek: 0, en: '00:00 · Private Launch & 3D Core', zh: '00:00 · 隐私认购与 3D 密文核' },
  { code: '02', seek: 37.4, en: '00:37 · Why Zama FHE Governance', zh: '00:37 · 为何必须用 Zama FHE' },
  { code: '03', seek: 64.5, en: '01:05 · Universe History Map', zh: '01:05 · 发射台历史星球地图' },
  { code: '04', seek: 94.6, en: '01:35 · 3D Arena & Tax Vault', zh: '01:35 · 3D 沙盒与金库水晶' },
  { code: '05', seek: 121.3, en: '02:01 · Live Chain 97 Receipts', zh: '02:01 · BSC 97 实网闭环回执' },
];

function togglePlay() {
  const v = videoEl.value;
  if (!v) return;
  if (v.paused) v.play().catch(() => {});
  else v.pause();
}

function toggleMute() {
  const v = videoEl.value;
  if (!v) return;
  v.muted = !v.muted;
  muted.value = v.muted;
  showToast(muted.value ? tr('Cinema audio muted', '影片配音已静音') : tr('Cinema voiceover enabled', '影片女声解说已开启'));
}

function seekTo(sec, idx) {
  const v = videoEl.value;
  if (!v) return;
  v.currentTime = sec;
  activeChapter.value = idx;
  v.play().catch(() => {});
}

function onTimeUpdate() {
  const t = videoEl.value?.currentTime || 0;
  let found = 0;
  chapters.forEach((c, idx) => {
    if (t >= c.seek - 0.25) found = idx;
  });
  activeChapter.value = found;
}
</script>
