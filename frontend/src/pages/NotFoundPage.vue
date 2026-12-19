<template>
  <SiteHeader active="404" />
  <main id="main-content" class="notfound-wrap">
    <div class="notfound-code">404</div>
    <h1>{{ tr('Route hidden in the fog.', '该页面已隐没于迷雾之中。') }}</h1>
    <p class="lead">
      {{ tr('Return to the live BSC Testnet 97 sealed-bid launchpad or jump straight to the 60-second judge verification pack.', '请返回 BSC 测试网 97 隐私发射首页，或直接前往 60 秒评委验真页。') }}
    </p>
    <div class="arena-btn-group">
      <a class="btn primary" href="/">{{ tr('Return to Launchpad', '返回发射台首页') }}</a>
      <a class="btn" href="/judge">{{ tr('Open Judge 60s Pack', '打开评委验真页') }}</a>
    </div>
  </main>
  <SiteFooter />
</template>

<script setup>
import SiteHeader from '../components/SiteHeader.vue';
import SiteFooter from '../components/SiteFooter.vue';
import { tr } from '../lib/protocol.js';
</script>
