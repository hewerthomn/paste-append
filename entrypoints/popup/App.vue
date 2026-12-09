<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ClipboardPlus } from 'lucide-vue-next'
import { browser } from 'wxt/browser'
import { DEFAULTS, loadSettings, saveSettings } from '../../core/settings'
import { MODES } from '../../core/separators'
import { modeLabels, words } from '../../core/i18n'

const settings = ref({ ...DEFAULTS })
const ready = ref(false)
const saving = ref(false)
const notice = ref('')
const t = computed(() => words(settings.value))
const formats = computed(() => modeLabels(settings.value))
const toggles = ['enabled','showButton','keepFocus','scrollEnd','feedback'] as const
onMounted(async () => {
  try { settings.value = await loadSettings(); ready.value = true }
  catch { notice.value = t.value.saveFailed }
})
async function save() {
  saving.value = true
  try { await saveSettings(settings.value); notice.value = t.value.saved }
  catch { notice.value = t.value.saveFailed }
  finally { saving.value = false }
}
async function reset() { settings.value = { ...DEFAULTS }; await save() }
function shortcuts() { void browser.tabs.create({ url: 'chrome://extensions/shortcuts' }) }
</script>

<template>
  <main class="p-4 space-y-4 text-sm">
    <header class="flex items-center gap-3 border-b border-zinc-300 dark:border-zinc-700 pb-3">
      <span class="rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 p-2"><ClipboardPlus :size="24"/></span>
      <div><h1 class="text-lg font-semibold">Paste Append</h1><p class="text-xs opacity-65">ChatGPT · v0.1.1</p></div>
    </header>
    <form class="space-y-3" @submit.prevent="save">
      <fieldset :disabled="!ready || saving" class="space-y-3 disabled:opacity-60">
        <label v-for="key in toggles" :key="key" class="flex items-center justify-between gap-3">
          <span>{{ t[key] }}</span><input type="checkbox" v-model="settings[key]"/>
        </label>
        <label class="block space-y-1"><span>{{ t.format }}</span>
          <select v-model="settings.mode"><option v-for="mode in MODES" :key="mode" :value="mode">{{ formats[mode] }}</option></select>
        </label>
        <label v-if="settings.mode === 'custom'" class="block space-y-1"><span>{{ t.custom }}</span>
          <input type="text" maxlength="2000" v-model="settings.custom" spellcheck="false"/>
        </label>
        <label class="block space-y-1"><span>{{ t.position }}</span>
          <select v-model="settings.position"><option value="mic">{{ t.mic }}</option><option value="send">{{ t.send }}</option><option value="attach">{{ t.attach }}</option></select>
        </label>
        <label class="block space-y-1"><span>{{ t.language }}</span>
          <select v-model="settings.language"><option value="auto">Auto</option><option value="pt">Português</option><option value="en">English</option></select>
        </label>
        <div class="flex gap-2">
          <button type="submit" class="flex-1 rounded-lg bg-blue-700 text-white px-3 py-2 font-medium">{{ t.save }}</button>
          <button type="button" class="rounded-lg border border-zinc-400 px-3 py-2" @click="reset">{{ t.reset }}</button>
        </div>
      </fieldset>
    </form>
    <button type="button" class="w-full text-left text-blue-700 dark:text-blue-300 underline" @click="shortcuts">{{ t.shortcuts }}</button>
    <p v-if="notice" role="status" class="text-xs">{{ notice }}</p>
    <p class="text-xs opacity-70">{{ t.privacy }}</p>
  </main>
</template>
