<template>
  <footer class="site-footer">
    <a class="brand" href="/" aria-label="FOG LAUNCH">
      <img src="/assets/foglaunch-transparent.png" alt="FOG LAUNCH emblem" width="24" height="24">
      <span class="brand-word">FOG LAUNCH</span>
    </a>
    <div class="footer-meta">
      <span class="footer-chip">
        <i class="sq"></i>
        <span>BSC Testnet 97 · <strong id="footer-block">{{ blockText }}</strong></span>
      </span>
      <a href="https://github.com/FogLaunch/FogLaunch" target="_blank" rel="noopener noreferrer">GitHub ↗</a>
      <a href="/judge">{{ tr('Judge 60s', '评委验证') }} ↗</a>
    </div>
    <a class="footer-top" href="#main-content">{{ tr('Back to top', '返回顶部') }} ↑</a>
  </footer>
</template>

<script setup>
import { computed } from 'vue';
import { fogStore, tr } from '../lib/protocol.js';

const blockText = computed(() =>
  fogStore.blockNumber ? `BLOCK ${fogStore.blockNumber.toLocaleString('en-US')}` : 'SYNCING 97',
);
</script>
