export { customerApi, customerKeys } from "./api/customer-api";
export {
  useCreateCustomer,
  useCustomer,
  useCustomerOrders,
  useCustomerSearch,
  useCustomers,
  useUpdateCustomer,
} from "./hooks/use-customers";
export { CustomerDialog } from "./components/customer-dialog";
export type {
  Customer,
  CustomerDetail,
  CustomerOrder,
  CustomerPayload,
} from "./types/customer.types";
