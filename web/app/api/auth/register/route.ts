import { proxyCredentialFlow } from "../_shared";

export async function POST(req: Request) {
  return proxyCredentialFlow(req, "register");
}
