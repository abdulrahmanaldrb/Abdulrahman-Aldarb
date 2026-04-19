import * as React from 'react';

interface StatCardProps {
    title: string;
    value: React.ReactNode;
    icon: React.ReactNode;
    trend?: {
        value: number;
        isPositive: boolean;
    };
    color?: 'blue' | 'green' | 'purple' | 'orange' | 'red' | 'yellow';
}

const StatCard: React.FC<StatCardProps> = ({ title, value, icon, trend, color = 'blue' }) => {
    const colorStyles = {
        blue: 'from-blue-500/20 to-blue-600/5 border-blue-500/20 text-blue-500',
        green: 'from-green-500/20 to-green-600/5 border-green-500/20 text-green-500',
        purple: 'from-purple-500/20 to-purple-600/5 border-purple-500/20 text-purple-500',
        orange: 'from-orange-500/20 to-orange-600/5 border-orange-500/20 text-orange-500',
        red: 'from-red-500/20 to-red-600/5 border-red-500/20 text-red-500',
        yellow: 'from-yellow-500/20 to-yellow-600/5 border-yellow-500/20 text-yellow-500',
    };

    const activeColor = colorStyles[color];

    return (
        <div className={`
            relative overflow-hidden rounded-2xl p-6
            bg-gradient-to-br ${activeColor}
            border backdrop-blur-sm
            transition-all duration-300 hover:scale-[1.02] hover:shadow-lg
        `}>
            {/* Background Glow */}
            <div className="absolute -right-6 -top-6 w-24 h-24 rounded-full bg-white/5 blur-2xl" />

            <div className="relative flex justify-between items-start">
                <div>
                    <p className="text-sm font-medium text-gray-400 mb-1">{title}</p>
                    <h3 className="text-3xl font-bold text-white tracking-tight">{value}</h3>

                    {trend && (
                        <div className={`flex items-center mt-2 text-xs font-medium ${trend.isPositive ? 'text-green-400' : 'text-red-400'}`}>
                            <span>{trend.isPositive ? '+' : ''}{trend.value}%</span>
                            <span className="ml-1 text-gray-500">vs last month</span>
                        </div>
                    )}
                </div>

                <div className={`p-3 rounded-xl bg-white/5 border border-white/10 ${activeColor.split(' ').pop()}`}>
                    {icon}
                </div>
            </div>
        </div>
    );
};

export default StatCard;
