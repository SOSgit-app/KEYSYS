type Listener<T> = (payload: T) => void

export function createEventBus<T>() {
  const listeners = new Set<Listener<T>>()

  return {
    emit(payload: T) {
      listeners.forEach((listener) => listener(payload))
    },
    subscribe(callback: Listener<T>) {
      listeners.add(callback)
      return () => {
        listeners.delete(callback)
      }
    }
  }
}
