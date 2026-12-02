'use client'

import Link from 'next/link'
import { useState, type FormEvent } from 'react'
import { Brand } from '@/components/brand'
import { browserClient } from '@/lib/supabase/browser'
import { useLinkFragment } from '@/lib/use-link-fragment'

const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)

export default function InvitePage() {
  const invite = useLinkFragment()
  const [busy, setBusy] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [message, setMessage] = useState('')
  const validInvite = invite !== null && /^[0-9a-f]{64}$/.test(invite)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!configured || !validInvite || busy) return

    const form = new FormData(event.currentTarget)
    const email = String(form.get('email')).trim()
    const password = String(form.get('password'))
    setMessage('')
    setBusy(true)

    try {
      const db = browserClient()
      const { error } = await db.auth.signUp({
        email,
        password,
        options: {
          data: { gasoline_invite: invite },
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      })

      if (!error || error.code === 'user_already_exists') {
        window.history.replaceState(null, '', window.location.pathname)
        setSubmitted(true)
      } else if (error.status === 403) {
        setMessage('Convite inválido ou expirado. Peça um novo link ao grupo.')
      } else if (error.status === 429) {
        setMessage('Muitas solicitações. Aguarde alguns minutos antes de tentar novamente.')
      } else if (error.code === 'weak_password') {
        setMessage('Escolha uma senha mais longa e difícil de adivinhar.')
      } else {
        setMessage('Não foi possível criar a conta agora. Tente novamente em instantes.')
      }
    } catch {
      setMessage('Não foi possível criar a conta agora. Tente novamente em instantes.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-content">
        <Brand />
        <div className="auth-heading">
          <h1>{submitted ? 'Confira seu e-mail' : 'Criar conta'}</h1>
          <p>{submitted ? 'Se o cadastro foi aceito, você receberá um link para confirmar seu e-mail.' : 'Entre no grupo para compartilhar e comparar preços de combustível.'}</p>
        </div>
        {submitted ? (
          <p className="hint" role="status">Se já tem conta, entre pelo login ou solicite a recuperação de senha.</p>
        ) : !configured ? (
          <p className="form-error">O cadastro está indisponível no momento.</p>
        ) : validInvite ? (
          <form onSubmit={submit} className="auth-form">
            <label htmlFor="invite-email">E-mail</label>
            <input id="invite-email" name="email" type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} required />
            <label htmlFor="invite-password">Senha</label>
            <input id="invite-password" name="password" type="password" autoComplete="new-password" minLength={8} required />
            <p className="hint">Use pelo menos 8 caracteres.</p>
            <button className="primary-button" type="submit" disabled={busy}>{busy ? 'Criando conta…' : 'Criar conta'}</button>
            {message && <p className="form-error" role="alert">{message}</p>}
          </form>
        ) : invite !== null && (
          <p className="form-error">Abra o link de convite que você recebeu do grupo.</p>
        )}
        <Link className="text-button" href="/login">Ir para o login</Link>
      </div>
    </main>
  )
}
