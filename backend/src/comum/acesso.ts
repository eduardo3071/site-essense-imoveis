import { CanActivate, ExecutionContext, Injectable, SetMetadata, UnauthorizedException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { Request } from "express";
import { timingSafeEqual } from "node:crypto";

export const PUBLICA = "rota_publica";
/** Rota aberta para o site e visitantes (catálogo, busca, contatos). */
export const Publica = () => SetMetadata(PUBLICA, true);

/** Token das rotas /admin: cabeçalho Authorization: Bearer ou X-Admin-Token. */
export function tokenValido(recebido: string) {
  const esperado = process.env.ADMIN_API_TOKEN ?? "";
  if (!esperado || !recebido) return false;
  const a = Buffer.from(recebido);
  const b = Buffer.from(esperado);
  return a.length === b.length && timingSafeEqual(a, b);
}

@Injectable()
export class AcessoGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(ctx: ExecutionContext) {
    if (this.reflector.getAllAndOverride<boolean>(PUBLICA, [ctx.getHandler(), ctx.getClass()])) return true;
    const req = ctx.switchToHttp().getRequest<Request>();
    const recebido = String(req.headers["x-admin-token"] ?? "") || String(req.headers.authorization ?? "").replace(/^Bearer\s+/i, "");
    if (!tokenValido(recebido.trim())) throw new UnauthorizedException("Token de administrador inválido ou ausente.");
    return true;
  }
}
