export interface SamplePlatformSettings {
  portalName: string;
  supportEmail: string;
  defaultTimezone: string;
  defaultCurrency: string;
  defaultPageSize: number;
  allowManualEnrollments: boolean;
  autoIssueCertificates: boolean;
  defaultPassingScore: number;
  notifyOnEnrollment: boolean;
  notifyOnCompletion: boolean;
  notifyOnBillingEvent: boolean;
  smtpSenderAddress: string;
}

export const SAMPLE_PLATFORM_SETTINGS: SamplePlatformSettings = {
  portalName: "HRX LMS",
  supportEmail: "lms-support@hrx-enterprise.example",
  defaultTimezone: "UTC",
  defaultCurrency: "INR",
  defaultPageSize: 10,
  allowManualEnrollments: true,
  autoIssueCertificates: true,
  defaultPassingScore: 75,
  notifyOnEnrollment: true,
  notifyOnCompletion: true,
  notifyOnBillingEvent: true,
  smtpSenderAddress: "notifications@hrx-enterprise.example",
};

