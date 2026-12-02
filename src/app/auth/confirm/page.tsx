'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Brand } from '@/components/brand'
import { browserClient } from '@/lib/supabase/browser'
import { useLinkFragment } from '@/lib/use-link-fragment'

export default function ConfirmEmailPage() {
  const router = useRouter()
  const fragment = useLinkFragment()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const params = new URLSearchParams(fragment ?? '')
  const type = params.get('type')
  const tokenHash = params.get('token_hash')
  const validLink = (type === 'email' || type === 'recovery') && Boolean(tokenHash)
  const isRecovery = type === 'recovery'

  async function confirm() {
    if (busy || !tokenHash || (type !== 'email' && type !== 'recovery')) return

    setBusy(true)
    setMessage('')
    try {
      const { error } = await browserClient().auth.verifyOtp({ type, token_hash: tokenHash })
      if (!error) {
        router.replace(isRecovery ? '/reset-password' : '/home')
        router.refresh()
        return
      }
      setMessage(error.code === 'otp_expired' ? 'Este link expirou ou já foi usado. Solicite um novo.' : 'Não foi possível validar o link. Tente novamente.')
    } catch {
      setMessage('Não foi possível validar o link. Tente novamente.')
    }
    setBusy(false)
  }

  return (
    <main className="auth-page">
      <div className="auth-content">
        <Brand />
        <div className="auth-heading">
          <h1>{isRecovery ? 'Redefinir senha' : 'Confirmar e-mail'}</h1>
          <p>{isRecovery ? 'Continue para escolher uma nova senha.' : 'Confirme seu endereço para entrar no Gasoline.'}</p>
        </div>
        <div className="auth-form">
          {validLink && <button type="button" className="primary-button" onClick={confirm} disabled={busy}>{busy ? 'Aguarde…' : isRecovery ? 'Continuar' : 'Confirmar e-mail'}</button>}
          {fragment !== null && !validLink && <p className="form-error">Abra o link recebido por e-mail para continuar.</p>}
          {message && <p className="form-error" role="alert">{message}</p>}
        </div>
        <Link className="text-button" href="/login">Voltar ao login</Link>
      </div>
    </main>
  )
}
