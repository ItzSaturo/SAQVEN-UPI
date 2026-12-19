import { DurableObject } from "cloudflare:workers";

const CONTAINER_ENV = [
  "NODE_ENV", "YOUPI_MODE", "YOUPI_BIND_HOST", "USE_SQLITE_FALLBACK", "SQLITE_DB_PATH",
  "PAYMENT_API_PORT", "CHECKOUT_PORTAL_PORT", "MERCHANT_ADMIN_PORT", "HELP_PORT",
  "BASE_PAYMENT_API_URL", "BASE_CHECKOUT_URL", "BASE_ADMIN_URL", "BASE_HELP_URL",
  "YOUPI_ALLOWED_ORIGINS", "YOUPI_ALLOWED_RETURN_ORIGINS", "CHECKOUT_FRAME_ANCESTORS",
  "DEFAULT_APP_NAME", "DEFAULT_PRIMARY_COLOR", "DEFAULT_SUPPORT_EMAIL", "DEFAULT_SUPPORT_PHONE",
  "DEFAULT_LOGO_URL", "DEFAULT_HIDE_POWERED_BY", "DEFAULT_FOOTER_GUARANTEE",
  "DEFAULT_PAYEE_VPA", "PHONEPE_REGISTERED_MOBILE", "ADMIN_API_TOKEN", "JWT_SECRET",
  "ENCRYPTION_MASTER_KEY", "INITIAL_ADMIN_EMAIL", "INITIAL_ADMIN_PASSWORD",
  "PAYMENT_ACTIVE_WINDOW_MS", "PAYMENT_PROCESSING_WINDOW_MS", "LATE_OBSERVATION_WINDOW_MS",
  "WEBHOOK_MAX_RETRIES", "WEBHOOK_RETRY_INTERVAL_MS", "WEBHOOK_INITIAL_BACKOFF_MS",
  "YOUPI_WEBHOOK_SECRET", "YOUPI_MERCHANT_ID", "YOUPI_MERCHANT_API_KEY",
];

export class YouPIContainer extends DurableObject {
  starting;

  async fetch(request) {
    this.starting ??= this.startAndWait().finally(() => { this.starting = undefined; });
    await this.starting;
    const url = new URL(request.url);
    url.protocol = "http:";
    url.host = "container";
    const forwarded = new Request(url, request);
    forwarded.headers.delete("host");
    return this.ctx.container.getTcpPort(7000).fetch(forwarded);
  }

  async startAndWait() {
    const container = this.ctx.container;
    if (!container.running) {
      const runtime = Object.fromEntries(CONTAINER_ENV.map((key) => [key, this.env[key]]).filter(([, value]) => value !== undefined));
      runtime.NODE_ENV ||= "production";
      runtime.YOUPI_MODE ||= "production";
      runtime.YOUPI_BIND_HOST ||= "0.0.0.0";
      runtime.PAYMENT_API_PORT ||= "6100";
      runtime.CHECKOUT_PORTAL_PORT ||= "7000";
      container.start({ image: container.images.base, instance: "lite", enableInternet: true, env: runtime });
    }
    await container.setInactivityTimeout(2 * 60 * 60 * 1000);
    const health = container.getTcpPort(6100);
    for (let attempt = 0; attempt < 100; attempt++) {
      try {
        const response = await health.fetch("http://container/health", { signal: AbortSignal.timeout(1000) });
        await response.body?.cancel();
        if (response.ok) return;
      } catch {}
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
    throw new Error("YouPI did not become ready on port 6100");
  }
}

export default {
  fetch(request, _env, ctx) {
    return ctx.exports.YouPIContainer.getByName("production").fetch(request);
  },
};
