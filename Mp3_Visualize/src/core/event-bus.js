/**
 * src/core/event-bus.js
 * 모듈 간 느슨한 결합(Loose Coupling)을 위한 경량 이벤트 버스
 */
class EventBus {
  constructor() {
    this.listeners = new Map();
  }

  on(eventName, callback) {
    if (!this.listeners.has(eventName)) {
      this.listeners.set(eventName, new Set());
    }
    this.listeners.get(eventName).add(callback);
    return () => this.off(eventName, callback);
  }

  off(eventName, callback) {
    const set = this.listeners.get(eventName);
    if (set) set.delete(callback);
  }

  emit(eventName, payload) {
    const set = this.listeners.get(eventName);
    if (!set) return;
    set.forEach((cb) => {
      try {
        cb(payload);
      } catch (err) {
        console.error(`[EventBus:${eventName}] 핸들러 오류:`, err);
      }
    });
  }
}

export const eventBus = new EventBus();
