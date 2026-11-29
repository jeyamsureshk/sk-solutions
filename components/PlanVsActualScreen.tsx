import React, { useMemo, useState, useEffect, memo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';

interface ModelSummary {
  model: string;
  totalQuantity: number;
  recordCount: number;
  totalTarget?: number;
}

interface TeamSummary {
  team: string;
  unitsProduced: number;
  targetUnits: number;
  efficiency: number;
  recordCount: number;
  modelSummaries: ModelSummary[];
}

interface Props {
  teamSummary: TeamSummary;
  selectedDate: Date;
  period: 'day' | 'month' | 'year';
  planData: any;
  updatePlan: (model: string, field: string, value: any) => void;
  etaPickerModel: string | null;
  setEtaPickerModel: (value: string | null) => void;
  formatEtaDate: (date?: string) => string;
  formatDateDisplay: (date: Date) => string;
}

// --- EXTRACTED ROW COMPONENT ---
// Wrapped in React.memo to prevent re-rendering all rows when only one changes
const ModelRow = memo(({
  model,
  modelIndex,
  planTarget,
  currentPlan,
  actual,
  period,
  updatePlan,
  setEtaPickerModel,
  formatEtaDate
}: {
  model: ModelSummary;
  modelIndex: number;
  planTarget: number;
  currentPlan: any;
  actual: number;
  period: string;
  updatePlan: (model: string, field: string, value: any) => void;
  setEtaPickerModel: (value: string | null) => void;
  formatEtaDate: (date?: string) => string;
}) => {
  const key = model.model;
  
  const activePlanTarget = currentPlan?.plan_qty !== undefined && currentPlan?.plan_qty !== null 
    ? currentPlan.plan_qty 
    : planTarget;

  const isCompleted = activePlanTarget > 0 && actual >= activePlanTarget;
  const defaultRemark = currentPlan?.remarks || (isCompleted ? 'Completed' : '');
  const placeholderText = isCompleted ? 'Completed' : 'Remarks';

  // --- LOCAL STATE FOR SMOOTH TYPING ---
  // We hold the text locally while typing and only push to the parent on blur/end editing
  const [localQty, setLocalQty] = useState(activePlanTarget > 0 ? String(activePlanTarget) : '');
  const [localRemarks, setLocalRemarks] = useState(defaultRemark);

  // Sync local state if parent state changes from outside (e.g., date change)
  useEffect(() => {
    setLocalQty(activePlanTarget > 0 ? String(activePlanTarget) : '');
    setLocalRemarks(defaultRemark);
  }, [activePlanTarget, defaultRemark]);

  const handleQtyCommit = () => {
    const newValue = localQty === '' ? 0 : parseInt(localQty.replace(/[^0-9]/g, '')) || 0;
    if (newValue !== activePlanTarget) {
      updatePlan(key, 'plan_qty', newValue);
    }
  };

  const handleRemarksCommit = () => {
    if (localRemarks !== currentPlan?.remarks) {
      updatePlan(key, 'remarks', localRemarks);
    }
  };

  return (
    <View style={styles.modelItem}>
      <Text style={[styles.tableCell, { flex: 0.5 }]}>{modelIndex + 1}</Text>
      
      <Text style={[styles.modelNameCell, { flex: 1.4 }]} numberOfLines={2}>
        {model.model}
      </Text>

      {/* PLAN QUANTITY */}
      <View style={[styles.tableCell, { flex: 0.6 }]}>
        {period === 'day' ? (
          <TextInput
            style={styles.tableInput}
            keyboardType="numeric"
            value={localQty}
            onChangeText={setLocalQty}
            onEndEditing={handleQtyCommit}
            placeholder={planTarget > 0 ? String(planTarget) : "0"}
            placeholderTextColor="#9ca3af"
            selectTextOnFocus
          />
        ) : (
          <Text style={styles.tableCell}>{activePlanTarget.toLocaleString()}</Text>
        )}
      </View>

      {/* ACTUAL QUANTITY */}
      <Text style={[styles.tableCell, { flex: 0.6 }]}>
        {actual.toLocaleString()}
      </Text>

      {/* REMARKS */}
      <View style={[styles.tableCell, { flex: 1.9 }]}>
        {period === 'day' ? (
          <TextInput
            style={[styles.tableInput, { fontSize: 8.5, minHeight: 24 }]}
            value={localRemarks}
            onChangeText={setLocalRemarks}
            onEndEditing={handleRemarksCommit}
            placeholder={placeholderText}
            placeholderTextColor="#9ca3af"
            multiline
          />
        ) : (
          <Text style={{ fontSize: 8.5 }}>{defaultRemark || '-'}</Text>
        )}
      </View>

      {/* ETA */}
      <View style={[styles.tableCell, { flex: 0.6, flexDirection: 'row', justifyContent: 'center', alignItems: 'center' }]}>
        {period === 'day' ? (
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <TouchableOpacity onPress={() => setEtaPickerModel(key)}>
              <Text style={[styles.tableInput, { color: currentPlan?.eta ? '#374151' : '#9ca3af', fontSize: 8.5 }]}>
                {formatEtaDate(currentPlan?.eta) || '- - - -'}
              </Text>
            </TouchableOpacity>

            {currentPlan?.eta ? (
              <TouchableOpacity onPress={() => updatePlan(key, 'eta', '')} style={{ marginLeft: 2 }}>
                <Icon name="close" size={10} color="#EF4444" />
              </TouchableOpacity>
            ) : null}
          </View>
        ) : (
          <Text style={{ fontSize: 10 }}>{formatEtaDate(currentPlan?.eta) || '-'}</Text>
        )}
      </View>
    </View>
  );
}, (prevProps, nextProps) => {
  // Only re-render if this specific row's data changed
  return (
    prevProps.currentPlan === nextProps.currentPlan &&
    prevProps.actual === nextProps.actual &&
    prevProps.period === nextProps.period &&
    prevProps.modelIndex === nextProps.modelIndex
  );
});


// --- MAIN COMPONENT ---
export default function PlanVsActualScreen({
  teamSummary,
  selectedDate,
  period,
  planData,
  updatePlan,
  etaPickerModel,
  setEtaPickerModel,
  formatEtaDate,
  formatDateDisplay,
}: Props) {
  
  // Wrap the filtering and sorting in useMemo to prevent recalculating on every render
  const sortedModels = useMemo(() => {
    if (!teamSummary?.modelSummaries) return [];
    
    return teamSummary.modelSummaries
      .filter((item) => item?.model && item?.totalQuantity !== null && item?.totalQuantity !== undefined)
      .slice()
      .sort((a, b) => a.model.localeCompare(b.model));
  }, [teamSummary?.modelSummaries]);

  if (sortedModels.length === 0) {
    return null;
  }

  return (
    <View style={styles.modelList}>
      <View style={styles.planDateHeader}>
        <Text style={styles.planDateText}>
          Plan Date: {formatDateDisplay(selectedDate)}
        </Text>
      </View>

      <View style={styles.tableHeader}>
        <Text style={[styles.headerText, { flex: 0.5 }]}>S.No</Text>
        <Text style={[styles.headerText, { flex: 1.4, textAlign: 'left' }]}>Model Name</Text>
        <Text style={[styles.headerText, { flex: 0.6 }]}>Plan</Text>
        <Text style={[styles.headerText, { flex: 0.6 }]}>Actual</Text>
        <Text style={[styles.headerText, { flex: 1.9 }]}>Remarks</Text>
        <Text style={[styles.headerText, { flex: 0.6 }]}>ETA</Text>
      </View>

      {sortedModels.map((model, modelIndex) => {
        const key = model.model;
        const planTarget = model.totalTarget || 0; 
        const currentPlan = planData[key] || { plan_qty: undefined, remarks: '', eta: '' };
        const actual = Number(model.totalQuantity) || 0;

        return (
          <ModelRow
            key={key}
            model={model}
            modelIndex={modelIndex}
            planTarget={planTarget}
            currentPlan={currentPlan}
            actual={actual}
            period={period}
            updatePlan={updatePlan}
            setEtaPickerModel={setEtaPickerModel}
            formatEtaDate={formatEtaDate}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  modelList: { marginTop: 4 },
  planDateHeader: { paddingVertical: 8, alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#e5e7eb', marginBottom: 8 },
  planDateText: { fontSize: 12, fontWeight: '600', color: '#374151' },
  tableHeader: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, paddingHorizontal: 8, backgroundColor: '#e5e7eb', borderRadius: 6, marginBottom: 4 },
  headerText: { fontSize: 10, fontWeight: '600', color: '#374151', textAlign: 'center' },
  modelItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, paddingHorizontal: 8, backgroundColor: '#f9fafb', borderRadius: 6, marginBottom: -7 },
  modelNameCell: { textAlign: 'left', fontSize: 10, color: '#374151' },
  tableCell: { textAlign: 'center', fontSize: 10, color: '#374151' },
  tableInput: { textAlign: 'center', fontSize: 10, color: '#374151', paddingVertical: 0, paddingHorizontal: 0, backgroundColor: 'transparent' },
});
