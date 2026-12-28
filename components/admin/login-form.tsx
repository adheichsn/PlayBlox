"use client";
import { useActionState, useState } from "react";
import {
  ArrowRight,
  Eye,
  EyeOff,
  LoaderCircle,
  LockKeyhole,
  Mail,
} from "lucide-react";
import { loginAdmin } from "@/app/admin/actions";

export function AdminLoginForm() {
  const [state, action, pending] = useActionState(loginAdmin, { error: null });
  const [visible, setVisible] = useState(false);
  return (
    <form action={action} className="ad-form">
      <label htmlFor="admin-email">Alamat email</label>
      <div className="ad-field">
        <Mail size={18} aria-hidden="true" />
        <input
          id="admin-email"
          name="email"
          type="email"
          placeholder="admin@contoh.com"
          autoComplete="username"
          required
          maxLength={254}
          disabled={pending}
        />
      </div>
      <label htmlFor="admin-password">Kata sandi</label>
      <div className="ad-field">
        <LockKeyhole size={18} aria-hidden="true" />
        <input
          id="admin-password"
          name="password"
          type={visible ? "text" : "password"}
          placeholder="Masukkan kata sandi"
          autoComplete="current-password"
          required
          maxLength={1024}
          disabled={pending}
        />
        <button
          type="button"
          className="ad-password-toggle"
          aria-label={
            visible ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"
          }
          onClick={() => setVisible(!visible)}
        >
          {visible ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
      {state.error && (
        <p className="ad-form-error" role="alert">
          {state.error}
        </p>
      )}
      <button className="ad-primary" type="submit" disabled={pending}>
        {pending ? (
          <>
            <LoaderCircle className="ad-spin" size={18} /> Memeriksa akses...
          </>
        ) : (
          <>
            Masuk ke dashboard <ArrowRight size={18} />
          </>
        )}
      </button>
    </form>
  );
}
