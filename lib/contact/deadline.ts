// Plazo máximo para una operación OPCIONAL (nunca el aviso al buzón: ver la
// ruta). No cancela la operación de fondo (SMTP no se puede abortar a mitad),
// solo deja de esperarla.
export function withDeadline<T>(work: Promise<T>, ms: number, label: string): Promise<T> {
  // Sin plazo restante se corta ya: una promesa resuelta no le gana a un plazo vencido.
  if (ms <= 0) {
    work.catch(() => {}); // evita un rechazo sin manejar más tarde
    return Promise.reject(Object.assign(new Error(`Plazo vencido (${label}, ${ms} ms)`), { code: "ETIMEDOUT" }));
  }
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(Object.assign(new Error(`Plazo vencido (${label}, ${ms} ms)`), { code: "ETIMEDOUT" })),
      Math.max(0, ms),
    );
    work.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err: unknown) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}
