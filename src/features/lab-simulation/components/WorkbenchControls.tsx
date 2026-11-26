import React, { useState } from 'react';
import { Check, CircleAlert, Redo2, RotateCcw, TableProperties, Undo2, X, Sun } from 'lucide-react';
import InfoTooltip from '../../../shared/components/InfoTooltip';
import Select from '../../../shared/components/Select';
import type { ApparatusItem } from '../../../shared/types/lab';
import { ACTIVITY_2_SAMPLES } from '../../../shared/constants/lab';

interface WorkbenchControlsProps {
    activeActivity: 'Activity 1' | 'Activity 2' | 'Activity 3' | 'Activity 4';
    onUndo: () => void;
    onRedo: () => void;
    onReset: () => void;
    canUndo: boolean;
    canRedo: boolean;
    accessibilityMode: boolean;
    onToggleAccessibilityMode: () => void;
    apparatusList: ApparatusItem[];
    tableData: Record<string, { redLitmus: string, blueLitmus: string, classification: string, hibiscusIndicator?: string }>;
    onTableChange: (sample: string, field: 'redLitmus' | 'blueLitmus' | 'classification' | 'hibiscusIndicator', value: string) => void;
}

type VerificationStatus = 'correct' | 'incorrect' | 'incomplete';
type ObservationData = WorkbenchControlsProps['tableData'][string];
const NO_OBSERVABLE_COLOUR_CHANGE = 'No observable colour change';

const normalizeObservationValue = (value?: string) => {
    if (value === 'Pink' || value === 'No Change') return NO_OBSERVABLE_COLOUR_CHANGE;
    return value || '';
};

const WorkbenchControls: React.FC<WorkbenchControlsProps> = ({
    activeActivity,
    onUndo,
    onRedo,
    onReset,
    canUndo,
    canRedo,
    accessibilityMode,
    onToggleAccessibilityMode,
    apparatusList,
    tableData,
    onTableChange,
}) => {
    const [tableOpenByActivity, setTableOpenByActivity] = useState<Record<WorkbenchControlsProps['activeActivity'], boolean>>({
        'Activity 1': false,
        'Activity 2': false,
        'Activity 3': false,
        'Activity 4': false,
    });
    const [verificationByRow, setVerificationByRow] = useState<Record<string, VerificationStatus>>({});
    const isTableOpen = tableOpenByActivity[activeActivity];
    const hasObservationTable = activeActivity === 'Activity 2' || activeActivity === 'Activity 3' || activeActivity === 'Activity 4';
    const toggleTable = () => {
        if (!hasObservationTable) return;
        setTableOpenByActivity(prev => ({ ...prev, [activeActivity]: !prev[activeActivity] }));
    };
    const getVerificationKey = (label: string) => `${activeActivity}:${label}`;
    const handleTableValueChange = (
        label: string,
        field: 'redLitmus' | 'blueLitmus' | 'classification' | 'hibiscusIndicator',
        value: string
    ) => {
        const verificationKey = getVerificationKey(label);
        setVerificationByRow(current => {
            if (!(verificationKey in current)) return current;
            const next = { ...current };
            delete next[verificationKey];
            return next;
        });
        onTableChange(label, field, value);
    };
    const verifyObservation = (label: string, data: ObservationData) => {
        let status: VerificationStatus = 'incorrect';

        if (activeActivity === 'Activity 2') {
            const sampleTube = apparatusList.find(item =>
                item.type === 'test-tube' &&
                item.label === label &&
                (item.fullness || 0) > 0 &&
                item.hasIndicator
            );
            const actualIndicator = sampleTube?.chemicalType === 'acid'
                ? 'Red'
                : sampleTube?.chemicalType === 'base'
                    ? 'Green'
                    : sampleTube
                        ? NO_OBSERVABLE_COLOUR_CHANGE
                        : '';

            if (!data.hibiscusIndicator) {
                status = 'incomplete';
            } else if (!sampleTube) {
                status = 'incomplete';
            } else {
                status = normalizeObservationValue(data.hibiscusIndicator) === actualIndicator
                    ? 'correct'
                    : 'incorrect';
            }
        } else if (activeActivity === 'Activity 3') {
            const sampleTube = apparatusList.find(item =>
                item.type === 'test-tube' &&
                item.label === label &&
                (item.fullness || 0) > 0 &&
                item.hasIndicator
            );
            const knownSample = ACTIVITY_2_SAMPLES.find(s => s.label === label);
            const chemType = sampleTube?.chemicalType || knownSample?.type;
            const actualIndicator = chemType === 'acid'
                ? 'Red'
                : chemType === 'base'
                    ? 'Green'
                    : chemType
                        ? NO_OBSERVABLE_COLOUR_CHANGE
                        : '';
            const actualClassification = chemType === 'acid'
                ? 'Acid'
                : chemType === 'base'
                    ? 'Base'
                    : chemType
                        ? 'Neutral'
                        : '';

            if (!data.hibiscusIndicator || !data.classification) {
                status = 'incomplete';
            } else {
                status = normalizeObservationValue(data.hibiscusIndicator) === actualIndicator && data.classification === actualClassification
                    ? 'correct'
                    : 'incorrect';
            }
        } else {
            if (!data.redLitmus || !data.blueLitmus || !data.classification) {
                status = 'incomplete';
            } else {
                const sampleTube = apparatusList.find(item =>
                    item.type === 'test-tube' &&
                    item.label === label &&
                    (item.fullness || 0) > 0
                );
                const redLitmus = sampleTube
                    ? apparatusList.find(item =>
                        item.type === 'litmus-paper' &&
                        item.originalLitmusColor === 'red' &&
                        item.isDipped &&
                        item.lastDippedTubeId === sampleTube.id
                    )
                    : undefined;
                const blueLitmus = sampleTube
                    ? apparatusList.find(item =>
                        item.type === 'litmus-paper' &&
                        item.originalLitmusColor === 'blue' &&
                        item.isDipped &&
                        item.lastDippedTubeId === sampleTube.id
                    )
                    : undefined;

                if (!sampleTube || !redLitmus || !blueLitmus) {
                    status = 'incomplete';
                } else {
                    const actualRedLitmus = redLitmus.litmusColor === 'blue' ? 'Blue' : NO_OBSERVABLE_COLOUR_CHANGE;
                    const actualBlueLitmus = blueLitmus.litmusColor === 'red' ? 'Red' : NO_OBSERVABLE_COLOUR_CHANGE;
                    const actualClassification = sampleTube.chemicalType === 'acid'
                        ? 'Acid'
                        : sampleTube.chemicalType === 'base'
                            ? 'Base'
                            : 'Neutral';

                    status = normalizeObservationValue(data.redLitmus) === actualRedLitmus &&
                        normalizeObservationValue(data.blueLitmus) === actualBlueLitmus &&
                        data.classification === actualClassification
                        ? 'correct'
                        : 'incorrect';
                }
            }
        }

        setVerificationByRow(current => ({
            ...current,
            [getVerificationKey(label)]: status,
        }));
    };

    return (
        <>
            <div className="workbench-tools pointer-events-none absolute left-2 top-2 z-[100] flex items-start gap-2">
                <div className="pointer-events-auto flex items-center gap-1 rounded-xl border border-slate-200 bg-[#fffaf0]/95 p-1.5 shadow-lg backdrop-blur-sm">
                    <button
                        type="button"
                        onClick={onToggleAccessibilityMode}
                        className={`brand-button flex min-h-9 items-center justify-center gap-1 rounded-md border px-2 transition-all ${accessibilityMode ? 'bg-yellow-300 text-slate-950' : ''}`}
                        title="Toggle large text and high contrast"
                        aria-label="Toggle large text and high contrast display mode"
                        aria-pressed={accessibilityMode}
                    >
                        <Sun size={18} aria-hidden="true" />
                        <span className="hidden text-[0.68rem] font-black uppercase sm:inline">{accessibilityMode ? 'On' : 'A+'}</span>
                    </button>
                    <button
                        onClick={onUndo}
                        disabled={!canUndo}
                        className="brand-button flex h-9 w-9 items-center justify-center rounded-md border transition-all"
                        title="Undo (Ctrl+Z)"
                        aria-label="Undo last lab action"
                    >
                        <Undo2 size={18} />
                    </button>
                    <button
                        onClick={onRedo}
                        disabled={!canRedo}
                        className="brand-button flex h-9 w-9 items-center justify-center rounded-md border transition-all"
                        title="Redo (Ctrl+Y)"
                        aria-label="Redo last lab action"
                    >
                        <Redo2 size={18} />
                    </button>
                    <button
                        onClick={onReset}
                        className="brand-button flex h-9 w-9 items-center justify-center rounded-md border transition-all"
                        title="Reset Lab"
                        aria-label="Reset laboratory"
                    >
                        <RotateCcw size={18} />
                    </button>
                </div>
            </div>

            {hasObservationTable && (
                <div className="data-table-trigger pointer-events-auto absolute right-[clamp(18.75rem,30vw,28.125rem)] top-2 z-[110] mr-3">
                    <button
                        onClick={toggleTable}
                        className={`brand-button flex h-9 items-center justify-center gap-2 rounded-md border px-3 font-bold transition-all ${
                            isTableOpen ? 'ring-2 ring-orange-200' : ''
                        }`}
                        title="Data Table"
                    >
                        <TableProperties size={17} />
                        <span className="text-xs font-black uppercase tracking-wide">Data Table</span>
                    </button>
                </div>
            )}

            {hasObservationTable && isTableOpen && (
                <div className="observation-table-shell pointer-events-none absolute left-40 right-[calc(clamp(18.75rem,30vw,28.125rem)+8rem)] top-2 z-[120] flex justify-center">
                <div className="observation-table-panel pointer-events-auto w-full max-w-[42rem] bg-[#fefce8] rounded-lg shadow-2xl overflow-hidden border border-slate-300 animate-in slide-in-from-top-4 duration-300 font-['Comic_Sans_MS','Chalkboard_SE',sans-serif]">
                    <div className="bg-[#fff8ef] p-4 border-b-2 border-sky-400 flex items-center justify-between">
                        <span className="text-black font-bold text-base tracking-widest uppercase flex items-center gap-2">
                            <div className="w-2 h-2 bg-sky-400 rounded-full animate-pulse" />
                            Observation Table
                        </span>
                    </div>

                    <div className="p-0 overflow-y-auto max-h-[28.125rem]">
                        <table className="w-full table-fixed border-collapse">
                            <thead>
                                <tr className="h-[3rem] border-b border-sky-200/50 bg-sky-50/50">
                                    <th className="w-[20%] text-left pl-3 text-[0.75rem] text-sky-700 font-black uppercase tracking-tighter align-middle">Solution</th>
                                    {(activeActivity === 'Activity 2' || activeActivity === 'Activity 3') ? (
                                        <th className={`${activeActivity === 'Activity 2' ? 'w-[35%]' : 'w-[32%]'} text-left px-1 text-[0.75rem] text-sky-700 font-black uppercase tracking-tighter align-middle`}>
                                            Hibiscus Flower Indicator <InfoTooltip title="Color Change" text="Type the color change observed" />
                                        </th>
                                    ) : (
                                        <>
                                            <th className="w-[22%] text-left px-1 text-[0.75rem] text-sky-700 font-black uppercase tracking-tighter align-middle">
                                                Red Litmus <InfoTooltip title="Color Change" text="Type the color the red litmus paper turned" />
                                            </th>
                                            <th className="w-[22%] text-left px-1 text-[0.75rem] text-sky-700 font-black uppercase tracking-tighter align-middle">
                                                Blue Litmus <InfoTooltip title="Color Change" text="Type the color the blue litmus paper turned" />
                                            </th>
                                        </>
                                    )}
                                    {activeActivity !== 'Activity 2' && (
                                        <th className={`${activeActivity === 'Activity 3' ? 'w-[32%]' : 'w-[25%]'} px-1 text-left text-[0.75rem] text-sky-700 font-black uppercase tracking-tighter align-middle`}>
                                            Conclusion <InfoTooltip title="Classification" text="State if the substance is an Acid, Base, or Neutral" align="right" />
                                        </th>
                                    )}
                                    <th className={`${activeActivity === 'Activity 2' ? 'w-[45%]' : activeActivity === 'Activity 3' ? 'w-[16%]' : 'w-[11%]'} px-1 text-center text-[0.7rem] text-sky-700 font-black uppercase tracking-tighter align-middle`}>
                                        Verify
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="leading-none">
                                {Object.entries(tableData).map(([label, data]) => {
                                    const verificationStatus = verificationByRow[getVerificationKey(label)];

                                    return (
                                    <tr key={label} className="h-[3.25rem] group hover:bg-sky-500/5 transition-colors border-b border-sky-200/20">
                                        <td className="w-[20%] break-words pl-3 pr-1 font-bold text-slate-800 text-[0.82rem] leading-tight align-middle">{label}</td>

                                        {(activeActivity === 'Activity 2' || activeActivity === 'Activity 3') ? (
                                            <td className={`${activeActivity === 'Activity 2' ? 'w-[35%]' : 'w-[32%]'} px-1 align-middle`}>
                                                <Select
                                                    value={normalizeObservationValue(data.hibiscusIndicator)}
                                                    options={['Red', 'Green', NO_OBSERVABLE_COLOUR_CHANGE]}
                                                    placeholder="..."
                                                    onChange={(val) => handleTableValueChange(label, 'hibiscusIndicator', val)}
                                                />
                                            </td>
                                        ) : (
                                            <>
                                                <td className="w-[22%] px-1 align-middle">
                                                    <Select
                                                        value={normalizeObservationValue(data.redLitmus)}
                                                        options={['Red', 'Blue', NO_OBSERVABLE_COLOUR_CHANGE]}
                                                        placeholder="..."
                                                        onChange={(val) => handleTableValueChange(label, 'redLitmus', val)}
                                                    />
                                                </td>

                                                <td className="w-[22%] px-1 align-middle">
                                                    <Select
                                                        value={normalizeObservationValue(data.blueLitmus)}
                                                        options={['Red', 'Blue', NO_OBSERVABLE_COLOUR_CHANGE]}
                                                        placeholder="..."
                                                        onChange={(val) => handleTableValueChange(label, 'blueLitmus', val)}
                                                    />
                                                </td>
                                            </>
                                        )}

                                        {activeActivity !== 'Activity 2' && (
                                            <td className={`${activeActivity === 'Activity 3' ? 'w-[32%]' : 'w-[25%]'} px-1 align-middle`}>
                                                <Select
                                                    value={data.classification || ''}
                                                    options={['Acid', 'Base', 'Neutral']}
                                                    placeholder="Classification"
                                                    onChange={(val) => handleTableValueChange(label, 'classification', val)}
                                                />
                                            </td>
                                        )}
                                        <td className={`${activeActivity === 'Activity 2' ? 'w-[45%]' : activeActivity === 'Activity 3' ? 'w-[16%]' : 'w-[11%]'} px-1 text-center align-middle`}>
                                            <button
                                                type="button"
                                                onClick={() => verifyObservation(label, data)}
                                                className={`mx-auto flex h-7 w-7 items-center justify-center rounded-md border transition-colors ${
                                                    verificationStatus === 'correct'
                                                        ? 'border-emerald-600 bg-emerald-600 text-white'
                                                        : verificationStatus === 'incorrect'
                                                            ? 'border-red-600 bg-red-600 text-white'
                                                            : verificationStatus === 'incomplete'
                                                                ? 'border-amber-500 bg-amber-100 text-amber-800'
                                                                : 'border-slate-300 bg-white text-slate-700 hover:border-sky-500 hover:text-sky-700'
                                                }`}
                                                title={
                                                    verificationStatus === 'correct'
                                                        ? 'Correct classification'
                                                        : verificationStatus === 'incorrect'
                                                            ? 'The observation and classification do not match'
                                                            : verificationStatus === 'incomplete'
                                                                ? 'Complete the experiment observation and table row first'
                                                                : 'Verify classification'
                                                }
                                                aria-label={`Verify ${label} classification`}
                                            >
                                                {verificationStatus === 'incorrect'
                                                    ? <X size={16} strokeWidth={3} />
                                                    : verificationStatus === 'incomplete'
                                                        ? <CircleAlert size={15} strokeWidth={2.5} />
                                                        : <Check size={16} strokeWidth={3} />}
                                            </button>
                                            {verificationStatus === 'incorrect' && (
                                                <div className="mt-1 text-left text-[0.62rem] font-bold leading-tight text-red-700" role="alert">
                                                    Check the observed colour and classification against this solution.
                                                </div>
                                            )}
                                            {verificationStatus === 'incomplete' && (
                                                <div className="mt-1 text-left text-[0.62rem] font-bold leading-tight text-amber-700" role="alert">
                                                    Complete the observation and classification after testing this solution.
                                                </div>
                                            )}
                                        </td>
                                    </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
                </div>
            )}
        </>
    );
};

export default WorkbenchControls;
