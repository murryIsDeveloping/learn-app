/** What can go wrong with sound and microphone, in words that say what to do. */
export type VoiceProblem =
  | 'no-sound'
  | 'refused'
  | 'dismissed'
  | 'missing'
  | 'busy'
  | 'unsupported'
  | 'silent'
  | 'short'
  | 'failed'
  | 'check-offline'
  | 'check-refused'
  | 'check-nothing'
  | 'check-language'
  | 'check-failed'

export const PROBLEM_TEXT: Record<VoiceProblem, { title: string; help: string }> = {
  'no-sound': { title: 'This recording did not play', help: 'Try once more. If you are not online, open the app with a connection first, so that it can save everything.' },
  refused: {
    title: 'The microphone is blocked',
    help: 'Open this app in Chrome, tap the sign left of the address, then Permissions, and allow the microphone. If it is allowed there, look in the phone settings under Apps, Chrome, Permissions.',
  },
  dismissed: { title: 'The question was closed', help: 'Tap Try again, and choose Allow when the phone asks for the microphone.' },
  missing: { title: 'No microphone found', help: 'If you use a headset, connect it again or take it off.' },
  busy: { title: 'The microphone is in use', help: 'Another app may have it, or a call. Close that and try again.' },
  unsupported: { title: 'Recording does not work here', help: 'This browser cannot record, or the address does not start with https. Chrome can.' },
  silent: { title: 'That recording is silent', help: 'Swipe down from the top of the screen and check that microphone access is not switched off. Then come closer and try again.' },
  short: { title: 'That was too short', help: 'Tap once to start, speak, then tap Stop.' },
  failed: { title: 'The recording did not work', help: 'Try again. If it keeps failing, close the app and open it again.' },
  'check-offline': { title: 'The speech service cannot be reached', help: 'It needs a connection. Everything else works without one.' },
  'check-refused': { title: 'The speech service was refused', help: 'It needs the microphone, and speech recognition must be allowed on this phone.' },
  'check-nothing': { title: 'It heard nothing', help: 'Start speaking right after you tap, close to the phone.' },
  'check-language': { title: 'It does not know this language', help: 'The speech service of this phone cannot check this one. Comparing by ear still works.' },
  'check-failed': { title: 'The check did not work', help: 'Try again later. Nothing depends on it.' },
}

/** From an error of `getUserMedia` or `MediaRecorder`. */
export function micProblem(error: unknown): VoiceProblem {
  const { name, message } = error instanceof Error || error instanceof DOMException ? error : { name: '', message: '' }
  switch (name) {
    case 'NotAllowedError':
      // Chrome says which of the two it was. Closing the question does not block the next one.
      return /dismissed/i.test(message) ? 'dismissed' : 'refused'
    case 'SecurityError':
      return 'refused'
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'missing'
    case 'NotReadableError':
    case 'AbortError':
      return 'busy'
    case 'NotSupportedError':
      return 'unsupported'
    default:
      return 'failed'
  }
}

/** From the error codes of the Web Speech API. */
export function checkProblem(code: string): VoiceProblem {
  switch (code) {
    case 'network':
      return 'check-offline'
    case 'not-allowed':
    case 'service-not-allowed':
      return 'check-refused'
    case 'no-speech':
      return 'check-nothing'
    case 'audio-capture':
      return 'missing'
    case 'language-not-supported':
      return 'check-language'
    default:
      return 'check-failed'
  }
}
