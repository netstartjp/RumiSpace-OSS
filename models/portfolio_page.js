const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const PortfolioPage = sequelize.define('PortfolioPage', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    title: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    content: {
      type: DataTypes.TEXT,
      allowNull: false,
      comment: 'Markdown content'
    },
    template_id: {
      type: DataTypes.STRING,
      defaultValue: 'default',
      comment: 'Identifier for the visual style template'
    },
    slug: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: 'Custom URL path segment'
    },
    is_public: {
      type: DataTypes.BOOLEAN,
      defaultValue: true
    },
    order_index: {
      type: DataTypes.INTEGER,
      defaultValue: 0
    }
  }, {
    tableName: 'portfolio_pages',
    timestamps: true
  });

  return PortfolioPage;
};
