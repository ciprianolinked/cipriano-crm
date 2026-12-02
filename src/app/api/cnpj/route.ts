import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const raw = req.nextUrl.searchParams.get("cnpj") ?? "";
  const digits = raw.replace(/\D/g, "");
  if (digits.length !== 14) {
    return NextResponse.json(
      { error: "Informe um CNPJ válido com 14 dígitos" },
      { status: 400 }
    );
  }

  try {
    const res = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${digits}`, {
      headers: { Accept: "application/json" },
      next: { revalidate: 3600 },
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: "CNPJ não encontrado na Receita Federal" },
        { status: 404 }
      );
    }

    const data = await res.json();
    const addressParts = [
      data.descricao_tipo_de_logradouro,
      data.logradouro,
      data.numero,
      data.complemento,
      data.bairro,
      data.cep ? `CEP ${data.cep}` : "",
    ].filter(Boolean);

    return NextResponse.json({
      cnpj: digits.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5"),
      name: data.nome_fantasia || data.razao_social || "",
      company: data.razao_social || data.nome_fantasia || "",
      email: data.email || "",
      phone: data.ddd_telefone_1 || "",
      address: addressParts.join(", "),
      city: data.municipio || "",
      state: data.uf || "",
      segment: data.cnae_fiscal_descricao || "",
    });
  } catch (error) {
    console.error("CNPJ lookup error:", error);
    return NextResponse.json(
      { error: "Serviço de consulta CNPJ indisponível no momento" },
      { status: 502 }
    );
  }
}
