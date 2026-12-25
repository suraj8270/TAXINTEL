import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from 'recharts';

export default function RegimeComparisonChart({ newRegime, oldRegime }) {
  const data = [
    {
      name: 'New Tax Regime',
      tax: Math.round((newRegime?.totalTaxPayablePaise || 0) / 100),
    },
    {
      name: 'Old Tax Regime',
      tax: Math.round((oldRegime?.totalTaxPayablePaise || 0) / 100),
    },
  ];

  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} barSize={56}>
          <CartesianGrid strokeDasharray="3 3" stroke="#32353B" vertical={false} />
          <XAxis dataKey="name" stroke="#8E938C" fontSize={12} />
          <YAxis
            stroke="#8E938C"
            fontSize={11}
            tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: '#141517',
              borderColor: '#32353B',
              borderRadius: '12px',
              fontSize: '12px',
            }}
            formatter={(val) => [`₹${Number(val).toLocaleString('en-IN')}`, 'Final Tax']}
          />
          <Bar dataKey="tax" radius={[8, 8, 0, 0]}>
            <Cell fill="#FFC928" />
            <Cell fill="#F2F4F1" />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}