import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import type { OpenOrder } from '../../types/api'

const isUnused = (order: OpenOrder) => !order.items.length && /^Đơn \d+$/.test(order.name)

// Các đơn đang mở. Mọi thay đổi được lưu ngay xuống database nên chuyển màn hình, tắt app hay mất điện đều còn.
export const useOpenOrdersStore = defineStore('openOrders', () => {
  const orders = ref<OpenOrder[]>([])
  const activeId = ref(0)
  const saveError = ref('')
  const active = computed(() => orders.value.find(order => order.id === activeId.value))
  const saved = new Map<number, string>()

  async function save(order: OpenOrder) {
    const data = JSON.stringify(order)
    if (saved.get(order.id) === data) return
    saved.set(order.id, data)
    try {
      await window.api.openOrders.save(JSON.parse(data))
      saveError.value = ''
    } catch (err: any) {
      saved.delete(order.id)
      saveError.value = `Chưa lưu được đơn đang mở: ${err.message}`
    }
  }

  watch(orders, list => list.forEach(save), { deep: true })

  async function load() {
    const list = await window.api.openOrders.list()
    saved.clear()
    list.forEach(order => saved.set(order.id, JSON.stringify(order)))
    orders.value = list
    if (active.value) return
    if (list.length) activeId.value = list[0].id
    else await startNew()
  }

  /** Mở đơn trống, dùng lại đơn trống sẵn có thay vì tạo thêm tab. */
  async function startNew() {
    const unused = orders.value.find(isUnused)
    if (unused) {
      Object.assign(unused, { promotionId: 0, vatPercent: 0, paymentMethod: 'cash', paymentCode: '', cashReceived: 0 })
      activeId.value = unused.id
      return
    }
    const order = await window.api.openOrders.create()
    saved.set(order.id, JSON.stringify(order))
    orders.value.push(order)
    activeId.value = order.id
  }

  /** Bỏ đơn khỏi danh sách sau khi nó đã được xóa khỏi database. */
  async function close(id: number) {
    orders.value = orders.value.filter(order => order.id !== id)
    saved.delete(id)
    if (activeId.value === id) await startNew()
  }

  async function remove(id: number) {
    await window.api.openOrders.remove(id)
    await close(id)
  }

  return { orders, activeId, active, saveError, load, startNew, close, remove }
})
