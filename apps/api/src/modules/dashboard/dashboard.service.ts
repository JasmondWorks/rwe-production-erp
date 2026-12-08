import { dashboardRepository } from './dashboard.repository.js';
import type { DashboardResponse } from '@erp/contracts/modules/dashboard/dtos/index';

const LOW_STOCK_LIMIT = 10;
const ACTIVE_RUN_LIMIT = 5;
const RECENT_LIMIT = 5;

export const dashboardService = {
  async summary(): Promise<DashboardResponse> {
    const [lowStock, activeRuns, intake, finished] = await Promise.all([
      dashboardRepository.lowStock(LOW_STOCK_LIMIT),
      dashboardRepository.activeRuns(ACTIVE_RUN_LIMIT),
      dashboardRepository.recentIntake(RECENT_LIMIT),
      dashboardRepository.finishedStock(),
    ]);

    return {
      lowStock: {
        // The window carries the full count, so a truncated list still says
        // how many there are.
        count: Number(lowStock[0]?.total ?? 0),
        items: lowStock.map((row) => ({
          componentId: row.componentId,
          sku: row.sku,
          name: row.name,
          value: row.value,
          onHand: row.onHand,
          reorderLevel: row.reorderLevel,
          shortfall: row.shortfall,
        })),
      },
      activeRuns: {
        count: Number(activeRuns[0]?.total ?? 0),
        items: activeRuns.map((row) => ({
          id: row.id,
          code: row.code,
          productSku: row.productSku,
          plannedQty: row.plannedQty,
          goodSoFar: row.goodSoFar,
          exhaustedSources: row.exhaustedSources,
          startedAt: row.startedAt?.toISOString() ?? null,
        })),
      },
      recentIntake: intake.map((row) => ({
        id: row.id,
        code: row.code,
        componentSku: row.componentSku,
        componentName: row.componentName,
        manufacturerName: row.manufacturerName,
        qtyReceived: row.qtyReceived,
        arrivalDate: row.arrivalDate.toISOString(),
      })),
      finishedStock: finished,
    };
  },
};
