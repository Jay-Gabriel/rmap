import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import { ExpressInstrumentation } from '@opentelemetry/instrumentation-express';
import { HttpInstrumentation } from '@opentelemetry/instrumentation-http';
import { PgInstrumentation } from '@opentelemetry/instrumentation-pg';
import { NodeSDK } from '@opentelemetry/sdk-node';

export interface TelemetryOptions {
  endpoint?: string;
  serviceName?: string;
}

export interface TelemetryHandle {
  enabled: boolean;
  shutdown: () => Promise<void>;
}

const NOOP_HANDLE: TelemetryHandle = {
  enabled: false,
  shutdown: async () => {},
};

function parseValidOtlpEndpoint(raw: string | undefined): string | null {
  const endpoint = raw?.trim();
  if (!endpoint) return null;
  if (!URL.canParse(endpoint)) {
    console.warn('[telemetry] Invalid OTEL_EXPORTER_OTLP_ENDPOINT URL; tracing disabled.');
    return null;
  }
  const parsed = new URL(endpoint);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    console.warn(
      `[telemetry] Unsupported OTEL_EXPORTER_OTLP_ENDPOINT protocol "${parsed.protocol}"; tracing disabled.`,
    );
    return null;
  }
  return endpoint;
}

export function initTelemetry(opts?: TelemetryOptions): TelemetryHandle {
  const rawEndpoint = opts?.endpoint ?? process.env.OTEL_EXPORTER_OTLP_ENDPOINT;
  const endpoint = parseValidOtlpEndpoint(rawEndpoint);
  if (!endpoint) return NOOP_HANDLE;

  const serviceName = opts?.serviceName || process.env.OTEL_SERVICE_NAME || 'rmap-api';
  const sdk = new NodeSDK({
    serviceName,
    traceExporter: new OTLPTraceExporter({ url: endpoint, timeoutMillis: 3_000 }),
    metricReaders: [],
    instrumentations: [
      new HttpInstrumentation(),
      new ExpressInstrumentation(),
      new PgInstrumentation(),
    ],
  });

  sdk.start();

  let shutdownPromise: Promise<void> | null = null;
  return {
    enabled: true,
    shutdown: () => {
      shutdownPromise ??= sdk.shutdown().catch((err: unknown) => {
        console.warn('[telemetry] Shutdown failed:', err);
      });
      return shutdownPromise;
    },
  };
}
