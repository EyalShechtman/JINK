export function record(canvas: HTMLCanvasElement, failed: () => void) {
  const stream = canvas.captureStream(30)
  const release = () => stream.getTracks().forEach((track) => track.stop())
  try {
    const recorder = new MediaRecorder(stream)
    const chunks: Blob[] = []
    let save = false
    recorder.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data)
    }
    recorder.onerror = () => {
      save = false
      release()
      failed()
    }
    recorder.onstop = () => {
      release()
      if (!save) return
      if (!chunks.length) return failed()
      const type = chunks[0].type
      const link = document.createElement('a')
      link.href = URL.createObjectURL(new Blob(chunks, { type }))
      link.download = 'jink-court.' + (type.includes('mp4') ? 'mp4' : 'webm')
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 60000)
    }
    recorder.start()
    return (download: boolean) => {
      if (recorder.state === 'inactive') return
      save = download
      recorder.stop()
    }
  } catch (error) {
    release()
    throw error
  }
}
