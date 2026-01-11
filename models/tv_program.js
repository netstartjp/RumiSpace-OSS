module.exports = (sequelize) => {
  const { DataTypes } = require('sequelize');

  const TVProgram = sequelize.define('TVProgram', {
    title: {
      type: DataTypes.STRING,
      allowNull: false
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    thumbnail_path: {
      type: DataTypes.STRING,
      allowNull: true
    },
    category: {
      type: DataTypes.STRING,
      allowNull: true
    },
    schedule_start: {
      type: DataTypes.DATE,
      allowNull: true
    },
    schedule_end: {
      type: DataTypes.DATE,
      allowNull: true
    },
    visibility: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: 'public'
    },
    status: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: 'active'
    },
    created_by: {
      type: DataTypes.INTEGER,
      allowNull: true
    }
  }, {
    tableName: 'tv_programs'
  });

  return TVProgram;
};
