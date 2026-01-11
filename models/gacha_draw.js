const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const GachaDraw = sequelize.define('GachaDraw', {
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    year: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    event_key: {
      type: DataTypes.STRING,
      allowNull: true
    },
    event_date: {
      type: DataTypes.STRING,
      allowNull: true
    },
    draw_count: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0
    }
  }, {
    tableName: 'gacha_draws',
    timestamps: true,
    indexes: [
      {
        unique: true,
        fields: ['user_id', 'event_key', 'event_date']
      }
    ]
  });

  return GachaDraw;
};
