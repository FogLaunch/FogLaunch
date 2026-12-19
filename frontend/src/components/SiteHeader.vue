<template>
  <a class="skip-link" href="#main-content">{{ tr('Skip to main content', '跳至主要内容') }}</a>
  <header class="masthead" :class="{ stuck, expanded: menuOpen }" id="masthead">
    <a class="brand" href="/" aria-label="FOG LAUNCH">
      <img src="/assets/foglaunch-transparent.png" alt="FOG LAUNCH emblem" width="28" height="28">
      <span class="brand-word">FOG LAUNCH</span>
    </a>

    <nav class="links" id="links" aria-label="Primary navigation">
      <a href="/" :aria-current="active === 'home' ? 'page' : null">{{ tr('Launch', '认购') }}</a>
      <a href="/privacy" :aria-current="active === 'privacy' ? 'page' : null">{{ tr('Privacy', '隐私') }}</a>
      <a href="/vault" :aria-current="active === 'vault' ? 'page' : null">{{ tr('Vault', '金库') }}</a>
      <a href="/judge" :aria-current="active === 'judge' ? 'page' : null">{{ tr('Judge 60s', '评委验证') }}</a>
    </nav>

    <div class="tools">
      <button
        class="language"
        type="button"
        id="language"
        :lang="fogStore.cn ? 'en' : 'zh-Hans'"
        :aria-label="fogStore.cn ? 'Switch to English' : '切换中文'"
        @click="toggleLanguage"
      >
        {{ fogStore.cn ? 'EN' : '中文' }}
      </button>
      <button type="button" class="btn app" id="connect-wallet-btn" @click="connectEvmWallet">
        <span id="wallet-label">{{ fogStore.walletAddress ? shortAddr(fogStore.walletAddress) : tr('Connect wallet', '连接钱包') }}</span>
        <span class="arrow-glyph" aria-hidden="true">↗</span>
      </button>
      <button
        class="menu"
        id="menu"
        type="button"
        :aria-label="tr('Menu', '菜单')"
        aria-controls="links"
        :aria-expanded="String(menuOpen)"
        @click="menuOpen = !menuOpen"
      >
        <i></i><i></i>
      </button>
    </div>
  </header>
  <div class="scroll-progress" aria-hidden="true"></div>
  <div v-if="fogStore.toastVisible" id="toast" class="toast show" role="status" aria-live="polite">
    {{ fogStore.toastMessage }}
  </div>
</template>

<script setup>
import { onMounted, onUnmounted, ref } from 'vue';
import { connectEvmWallet, fogStore, shortAddr, toggleLanguage, tr } from '../lib/protocol.js';
import { initCinemaScroll } from '../lib/smooth-scroll.js';

defineProps({
  active: { type: String, default: 'home' },
});

const stuck = ref(false);
const menuOpen = ref(false);

const onScroll = () => {
  stuck.value = window.scrollY > 24;
};

const onKeyDown = (e) => {
  if (e.key === 'Escape') menuOpen.value = false;
};

let stopScroll = () => {};

onMounted(() => {
  onScroll();
  stopScroll = initCinemaScroll();
  window.addEventListener('scroll', onScroll, { passive: true });
  document.addEventListener('keydown', onKeyDown);
});

onUnmounted(() => {
  stopScroll();
  window.removeEventListener('scroll', onScroll);
  document.removeEventListener('keydown', onKeyDown);
});
</script>
