import { create } from 'zustand';
import { Customer, CustomerTransaction, Sale } from '../../shared/types/models.types';
import { CreateCustomerInput, UpdateCustomerInput, CustomerPaymentInput } from '../../shared/types/ipc.types';

interface CustomerState {
  customers: Customer[];
  selectedCustomer: Customer | null;
  transactions: CustomerTransaction[];
  customerSales: Sale[];
  isLoading: boolean;
  searchQuery: string;

  setSearchQuery: (query: string) => void;
  fetchCustomers: (search?: string) => Promise<void>;
  selectCustomer: (customer: Customer | null) => Promise<void>;
  createCustomer: (data: CreateCustomerInput) => Promise<{ success: boolean; customer?: Customer; error?: string }>;
  updateCustomer: (data: UpdateCustomerInput) => Promise<{ success: boolean; customer?: Customer; error?: string }>;
  deleteCustomer: (id: number) => Promise<{ success: boolean; error?: string }>;
  registerPayment: (data: CustomerPaymentInput) => Promise<{ success: boolean; error?: string }>;
}

export const useCustomerStore = create<CustomerState>((set, get) => ({
  customers: [],
  selectedCustomer: null,
  transactions: [],
  customerSales: [],
  isLoading: false,
  searchQuery: '',

  setSearchQuery: (searchQuery: string) => set({ searchQuery }),

  fetchCustomers: async (search?: string) => {
    set({ isLoading: true });
    try {
      if (window.api?.customers) {
        const query = search !== undefined ? search : get().searchQuery;
        const list = await window.api.customers.getAll(query);
        set({ customers: list });

        // Update selected customer if still in list
        const currentSelected = get().selectedCustomer;
        if (currentSelected) {
          const fresh = list.find((c) => c.id === currentSelected.id);
          if (fresh) {
            set({ selectedCustomer: fresh });
          }
        }
      }
    } catch (err) {
      console.error('[CustomerStore] Fetch failed:', err);
    } finally {
      set({ isLoading: false });
    }
  },

  selectCustomer: async (customer: Customer | null) => {
    set({ selectedCustomer: customer, transactions: [], customerSales: [] });
    if (!customer || !window.api?.customers) return;

    try {
      const [txs, sales] = await Promise.all([
        window.api.customers.getTransactions(customer.id),
        window.api.customers.getCustomerSales(customer.id),
      ]);
      set({ transactions: txs, customerSales: sales });
    } catch (err) {
      console.error('[CustomerStore] Failed loading customer history:', err);
    }
  },

  createCustomer: async (data: CreateCustomerInput) => {
    if (!window.api?.customers) return { success: false, error: 'API not available' };
    const res = await window.api.customers.create(data);
    if (res.success && res.customer) {
      await get().fetchCustomers();
    }
    return res;
  },

  updateCustomer: async (data: UpdateCustomerInput) => {
    if (!window.api?.customers) return { success: false, error: 'API not available' };
    const res = await window.api.customers.update(data);
    if (res.success && res.customer) {
      await get().fetchCustomers();
      if (get().selectedCustomer?.id === data.id) {
        set({ selectedCustomer: res.customer });
      }
    }
    return res;
  },

  deleteCustomer: async (id: number) => {
    if (!window.api?.customers) return { success: false, error: 'API not available' };
    const res = await window.api.customers.delete(id);
    if (res.success) {
      if (get().selectedCustomer?.id === id) {
        set({ selectedCustomer: null, transactions: [], customerSales: [] });
      }
      await get().fetchCustomers();
    }
    return res;
  },

  registerPayment: async (data: CustomerPaymentInput) => {
    if (!window.api?.customers) return { success: false, error: 'API not available' };
    const res = await window.api.customers.registerPayment(data);
    if (res.success && res.customer) {
      await get().fetchCustomers();
      await get().selectCustomer(res.customer);
    }
    return res;
  },
}));
