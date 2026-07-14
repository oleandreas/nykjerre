import { createApp } from 'vue'
import { createRouter, createWebHashHistory } from 'vue-router'
import App from './App.vue'
import ListView from './views/ListView.vue'
import DetailView from './views/DetailView.vue'
import SettingsView from './views/SettingsView.vue'
import AddCarView from './views/AddCarView.vue'
import SettPassordView from './views/SettPassordView.vue'
import TerningView from './views/TerningView.vue'
import './style.css'

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', name: 'list', component: ListView },
    { path: '/vekting', name: 'settings', component: SettingsView },
    { path: '/ny-bil', name: 'add', component: AddCarView },
    { path: '/rediger/:id', name: 'edit', component: AddCarView, props: true },
    { path: '/bil/:id', name: 'detail', component: DetailView, props: true },
    { path: '/sett-passord', name: 'sett-passord', component: SettPassordView },
    { path: '/terning', name: 'terning', component: TerningView }
  ],
  scrollBehavior() {
    return { top: 0 }
  }
})

createApp(App).use(router).mount('#app')
