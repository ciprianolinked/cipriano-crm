"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { deleteContract, deleteServiceOrder } from "@/lib/actions";

export function DeleteContractButton({ id }: { id: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      className="btn btn-danger"
      disabled={pending}
      onClick={() => {
        if (!confirm("Excluir esta minuta de contrato?")) return;
        start(async () => {
          await deleteContract(id);
          router.push("/manutencao");
          router.refresh();
        });
      }}
    >
      Excluir minuta
    </button>
  );
}

export function DeleteOsButton({ id }: { id: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      className="btn btn-danger"
      disabled={pending}
      onClick={() => {
        if (!confirm("Excluir esta ordem de serviço?")) return;
        start(async () => {
          await deleteServiceOrder(id);
          router.push("/os");
          router.refresh();
        });
      }}
    >
      Excluir OS
    </button>
  );
}
