export const superadminRoutes = {
  requests: "/dashboard/admin-approvals",
  users: "/dashboard/superadmin/users",
  deleted: "/dashboard/superadmin/deleted-accounts",
  otp: "/dashboard/superadmin/otp",
};

export const isSuperadminPath = (pathname: string) =>
  Object.values(superadminRoutes).includes(pathname);
