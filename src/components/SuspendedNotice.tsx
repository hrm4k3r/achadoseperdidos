export default function SuspendedNotice({ reason }: { reason: string | null }) {
  return (
    <div role="alert" className="rounded border border-red-300 bg-red-50 p-4 text-sm text-red-900">
      <p className="font-semibold">Sua conta está suspensa.</p>
      {reason && <p className="mt-1">Motivo: {reason}</p>}
      <p className="mt-1">Enquanto durar a suspensão, você não pode publicar, reivindicar nem denunciar. Se acredita que houve engano, fale com a administração da cidade.</p>
    </div>
  );
}
