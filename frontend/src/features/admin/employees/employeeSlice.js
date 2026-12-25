// frontend/src/features/admin/employees/employeeSlice.js
import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import {
  getAllEmployeesAPI,
  getEmployeeByIdAPI,
  createEmployeeAPI,
  editEmployeeAPI,
  updateEmployeeStatusAPI,
  updateEmployeeRolesAPI,
  deleteEmployeeAPI,
} from "./employeeAPI.js";

// Register this reducer as adminEmployees in src/app/store.js.
export const selectEmployeeState = (state) => state.adminEmployees;

const initialState = {
  employees: [],
  filters: null,
  pagination: {
    totalEmployees: 0,
    totalPages: 0,
    currentPage: 1,
    limit: 20,
    hasNextPage: false,
    hasPreviousPage: false,
  },
  isLoading: false,
  error: null,
  listRequestId: null,

  selectedEmployee: null,
  selectedId: null,
  isDetailsLoading: false,
  detailsError: null,
  detailsRequestId: null,

  pendingAction: null,
  mutationRequestId: null,
  mutationError: null,
  message: null,
};

export const getAllEmployees = createAsyncThunk(
  "adminEmployees/getAllEmployees",
  async (filters = {}, { signal, rejectWithValue }) => {
    try {
      const result = await getAllEmployeesAPI(filters, { signal });
      if (!Array.isArray(result.data) || !result.pagination) {
        return rejectWithValue("Invalid employee list response");
      }
      return result;
    } catch (error) {
      return rejectWithValue(error.message || "Unable to load employees");
    }
  },
);

export const getEmployeeById = createAsyncThunk(
  "adminEmployees/getEmployeeById",
  async (employeeId, { signal, rejectWithValue }) => {
    try {
      const result = await getEmployeeByIdAPI(employeeId, { signal });
      if (result.data?._id !== employeeId) {
        return rejectWithValue("Invalid employee details response");
      }
      return result;
    } catch (error) {
      return rejectWithValue(
        error.message || "Unable to load employee details",
      );
    }
  },
);

// Keep form values (especially passwords) out of Redux actions and DevTools.
// Each dispatch captures its own request function. Only the operation name
// enters action.meta.arg. All five writes support dispatch(...).unwrap().
const mutationType = "adminEmployees/mutate";
function mutate(operation, request) {
  return (dispatch, getState) => {
    const run = createAsyncThunk(
      mutationType,
      async (_, { rejectWithValue }) => {
        try {
          const result = await request();
          if (!result.data?._id)
            return rejectWithValue("Invalid employee response");
          return result;
        } catch (error) {
          return rejectWithValue(error.message || "Unable to update employees");
        }
      },
      { condition: () => !selectEmployeeState(getState()).pendingAction },
    );

    const task = dispatch(run(operation));
    task.then((action) => {
      if (!run.fulfilled.match(action)) return;
      const state = selectEmployeeState(getState());
      if (state.mutationRequestId !== action.meta.requestId || !state.filters)
        return;

      // Re-run the current search and sorting against the server after a write.
      const filters = { ...state.filters };
      if (
        operation === "delete" &&
        state.employees.length === 0 &&
        Number(filters.page) > 1 &&
        !state.isLoading
      ) {
        filters.page = Number(filters.page) - 1;
      }
      dispatch(getAllEmployees(filters));
    });
    return task;
  };
}

export const createEmployee = (form) =>
  mutate("create", () => createEmployeeAPI(form));

export const editEmployee = ({ employeeId, changes }) =>
  mutate("edit", () => editEmployeeAPI(employeeId, changes));

export const updateEmployeeStatus = ({ employeeId, userStatus }) =>
  mutate("status", () => updateEmployeeStatusAPI(employeeId, userStatus));

export const updateEmployeeRoles = ({ employeeId, userRole }) =>
  mutate("roles", () => updateEmployeeRolesAPI(employeeId, userRole));

export const deleteEmployee = (employeeId) =>
  mutate("delete", () => deleteEmployeeAPI(employeeId));

function clearDetails(state) {
  state.selectedEmployee = null;
  state.selectedId = null;
  state.detailsRequestId = null;
  state.isDetailsLoading = false;
  state.detailsError = null;
}

const employeeSlice = createSlice({
  name: "adminEmployees",
  initialState,
  reducers: {
    clearEmployeeDetails: clearDetails,
    clearEmployeeFeedback(state) {
      state.message = null;
      state.mutationError = null;
    },
    resetEmployees: () => initialState,
  },
  extraReducers: (builder) => {
    builder
      .addCase("adminAuth/clearAdminAuthSession", () => initialState)
      .addCase(getAllEmployees.pending, (state, action) => {
        state.listRequestId = action.meta.requestId;
        state.filters = { ...action.meta.arg };
        state.isLoading = true;
        state.error = null;
      })
      .addCase(getAllEmployees.fulfilled, (state, action) => {
        if (state.listRequestId !== action.meta.requestId) return;
        state.listRequestId = null;
        state.isLoading = false;
        state.employees = action.payload.data;
        state.pagination = action.payload.pagination;
      })
      .addCase(getAllEmployees.rejected, (state, action) => {
        if (state.listRequestId !== action.meta.requestId) return;
        state.listRequestId = null;
        state.isLoading = false;
        if (!action.meta.aborted)
          state.error = action.payload || action.error.message;
      })
      .addCase(getEmployeeById.pending, (state, action) => {
        clearDetails(state);
        state.selectedId = action.meta.arg;
        state.detailsRequestId = action.meta.requestId;
        state.isDetailsLoading = true;
      })
      .addCase(getEmployeeById.fulfilled, (state, action) => {
        if (state.detailsRequestId !== action.meta.requestId) return;
        state.selectedEmployee = action.payload.data;
        state.isDetailsLoading = false;
        state.detailsRequestId = null;
      })
      .addCase(getEmployeeById.rejected, (state, action) => {
        if (state.detailsRequestId !== action.meta.requestId) return;
        state.isDetailsLoading = false;
        state.detailsRequestId = null;
        if (!action.meta.aborted)
          state.detailsError = action.payload || action.error.message;
      })
      .addCase(mutationType + "/pending", (state, action) => {
        state.pendingAction = action.meta.arg;
        state.mutationRequestId = action.meta.requestId;
        state.mutationError = null;
        state.message = null;
      })
      .addCase(mutationType + "/rejected", (state, action) => {
        if (state.mutationRequestId !== action.meta.requestId) return;
        state.pendingAction = null;
        state.mutationRequestId = null;
        state.mutationError = action.payload || action.error.message;
      })
      .addCase(mutationType + "/fulfilled", (state, action) => {
        if (state.mutationRequestId !== action.meta.requestId) return;
        state.pendingAction = null;
        state.message = action.payload.message || "Changes saved";
        const employee = action.payload.data;
        const index = state.employees.findIndex(
          (item) => item._id === employee._id,
        );
        if (action.meta.arg === "delete") {
          if (index !== -1) state.employees.splice(index, 1);
          if (state.selectedId === employee._id) clearDetails(state);
        } else {
          if (index !== -1) state.employees[index] = employee;
          if (state.selectedId === employee._id) {
            state.detailsRequestId = null;
            state.isDetailsLoading = false;
            state.detailsError = null;
            state.selectedEmployee = employee;
          }
        }
      });
  },
});

export const { clearEmployeeDetails, clearEmployeeFeedback, resetEmployees } =
  employeeSlice.actions;
export default employeeSlice.reducer;
