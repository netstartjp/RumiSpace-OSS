const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Report = sequelize.define('Report', {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    title: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    content: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    status: {
      type: DataTypes.STRING, // 'active' or 'archived'
      defaultValue: 'active',
      allowNull: false
    },
    importance: {
      type: DataTypes.STRING, // 'normal', 'high'
      defaultValue: 'normal'
    }
  }, {
    tableName: 'reports',
    timestamps: true,
  });

  return Report;
};
