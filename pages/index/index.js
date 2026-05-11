const EXCEL_BASELINE_PARAMS = {
  B6: 95,
  B7: 261,
  B8: 0.88,
  B9: 0.02,
  B12: 3.45,
  B13: 0,
  B16: 234900,
  B18: 130500,
  B20: 0,
  B21: 0.03,
  B23: 11,
  B26: 0.5,
  B27: 0.915,
  B32: 722.410089941402
};

const DEFAULT_PARAMS = { ...EXCEL_BASELINE_PARAMS };

function parseParam(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function formatNumber(value, digits) {
  if (!Number.isFinite(value)) {
    return "-";
  }
  return value.toFixed(digits);
}

function calcB32FromB27(params, b27) {
  const years = 20; // 对应全生命周期现金流表 A4:A23
  const discount = 1 + params.B21;
  const degrade = 1 - params.B9;

  // O3 = N3*E3, E3=1, N3=F3-H3-L3-J3-I3=-(B16+B13)
  const o3 = -(params.B16 + params.B13);

  const c4 = params.B6 * params.B7 * params.B12;
  const d4 = params.B6 * params.B7 * params.B8 * params.B12;

  let sumO = o3;
  let c = c4;
  let d = d4;

  for (let a = 1; a <= years; a += 1) {
    const e = Math.pow(discount, -a);
    const f = d * b27;
    const i = a === params.B23 ? params.B18 : 0;
    const j = c * params.B26;
    const l = params.B20;
    const n = f - l - j - i; // H 行在该模型中从第 4 行开始为 0
    const o = n * e;
    sumO += o;

    c *= degrade;
    d *= degrade;
  }

  return sumO;
}

function solveB28ForTargetB32(params, targetB32) {
  const delta = 1e-6;
  const baseB32 = calcB32FromB27(params, params.B27);
  const shiftedB32 = calcB32FromB27(params, params.B27 + delta);
  const sensitivity = (shiftedB32 - baseB32) / delta;

  if (!Number.isFinite(baseB32)) {
    return {
      solved: false,
      message: "当前参数下 B32 无法计算。",
      baseB32,
      sensitivity
    };
  }

  if (!Number.isFinite(sensitivity) || Math.abs(sensitivity) < 1e-10) {
    return {
      solved: false,
      message: "当前参数下 B32 对 B27 不敏感，无法反算 B28。",
      baseB32,
      sensitivity
    };
  }

  const b27 = params.B27 + (targetB32 - baseB32) / sensitivity;
  const b28 = b27 - params.B26;
  const checkB32 = calcB32FromB27(params, b27);
  return {
    solved: true,
    message: "已完成反算（仅调整电价参数 B27）。",
    baseB32,
    sensitivity,
    b27,
    b28,
    checkB32
  };
}

Page({
  data: {
    paramKeys: Object.keys(DEFAULT_PARAMS).filter((k) => k !== "B32"),
    params: { ...DEFAULT_PARAMS },
    result: null
  },

  onLoad() {
    this.previewCalculate();
  },

  onInputParam(e) {
    const key = e.currentTarget.dataset.key;
    const value = e.detail.value;
    this.setData({
      [`params.${key}`]: value
    });
  },

  onResetDefaults() {
    this.setData({
      params: { ...DEFAULT_PARAMS }
    });
    this.previewCalculate();
  },

  onUseExcelBaseline() {
    this.setData({
      params: { ...EXCEL_BASELINE_PARAMS }
    });
    this.previewCalculate();
  },

  onCalculateTap() {
    this.previewCalculate();
  },

  previewCalculate() {
    const input = this.data.params;
    const params = {};
    Object.keys(DEFAULT_PARAMS).forEach((key) => {
      params[key] = parseParam(input[key], DEFAULT_PARAMS[key]);
    });

    const targetB32 = params.B32;
    const solved = solveB28ForTargetB32(params, targetB32);

    this.setData({
      result: {
        ...solved,
        targetB32,
        paramsUsed: params,
        display: {
          targetB32: formatNumber(targetB32, 6),
          baseB32: formatNumber(solved.baseB32, 6),
          sensitivity: formatNumber(solved.sensitivity, 6),
          b27: formatNumber(solved.b27, 6),
          b28: formatNumber(solved.b28, 6),
          checkB32: formatNumber(solved.checkB32, 6)
        }
      }
    });
  }
});
