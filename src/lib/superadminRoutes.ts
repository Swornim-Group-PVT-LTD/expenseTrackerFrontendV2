export const superadminRoutes = {
  requests: "/dashboard/admin-approvals",
  users: "/dashboard/superadmin/users",
  deleted: "/dashboard/superadmin/deleted-accounts",
  otp: "/dashboard/superadmin/otp",
  emailTemplates: "/dashboard/superadmin/email-templates",
};

export const isSuperadminPath = (pathname: string) =>
  Object.values(superadminRoutes).includes(pathname);
